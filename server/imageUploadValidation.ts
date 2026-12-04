import type { NextFunction, Request, Response } from "express";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

type MulterFile = Express.Multer.File;
const SUPPORTED_IMAGE_FORMATS = new Set(["png", "jpeg", "gif", "webp"]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);

export class InvalidUploadedImageError extends Error {
  constructor(
    message: string,
    public readonly filename: string,
  ) {
    super(message);
    this.name = "InvalidUploadedImageError";
  }
}

function isImageUpload(file: MulterFile): boolean {
  return file.mimetype.startsWith("image/") ||
    IMAGE_EXTENSIONS.has(path.extname(file.originalname).toLowerCase());
}

function assertCompleteImageContainer(
  content: Buffer,
  format: string,
  originalName: string,
): void {
  let complete = false;

  switch (format) {
    case "png":
      complete = content.length >= 12 &&
        content.subarray(content.length - 8, content.length - 4).toString("ascii") === "IEND";
      break;
    case "jpeg":
      complete = content.length >= 4 &&
        content[0] === 0xff &&
        content[1] === 0xd8 &&
        content[content.length - 2] === 0xff &&
        content[content.length - 1] === 0xd9;
      break;
    case "gif":
      complete = content.length >= 14 &&
        content.subarray(0, 3).toString("ascii") === "GIF" &&
        content[content.length - 1] === 0x3b;
      break;
    case "webp":
      complete = content.length >= 12 &&
        content.subarray(0, 4).toString("ascii") === "RIFF" &&
        content.subarray(8, 12).toString("ascii") === "WEBP" &&
        content.readUInt32LE(4) + 8 === content.length;
      break;
  }

  if (!complete) {
    throw new InvalidUploadedImageError(
      "이미지 데이터가 끝까지 저장되지 않았거나 컨테이너가 손상되었습니다.",
      originalName,
    );
  }
}

export async function validateUploadedImage(file: MulterFile): Promise<void> {
  if (!file.path) {
    throw new InvalidUploadedImageError("업로드된 이미지 파일을 읽을 수 없습니다.", file.originalname);
  }

  try {
    // Decode from a buffer so Sharp cannot retain a lock on the upload on Windows.
    const content = await fs.readFile(file.path);
    const image = sharp(content, {
      failOn: "error",
      limitInputPixels: 40_000_000,
      animated: true,
    });
    const metadata = await image.metadata();

    if (!metadata.format || !SUPPORTED_IMAGE_FORMATS.has(metadata.format)) {
      throw new InvalidUploadedImageError(
        "지원하지 않는 이미지 형식입니다. PNG, JPG, GIF, WebP만 업로드할 수 있습니다.",
        file.originalname,
      );
    }

    if (!metadata.width || !metadata.height) {
      throw new InvalidUploadedImageError("이미지 크기 정보를 확인할 수 없습니다.", file.originalname);
    }

    assertCompleteImageContainer(content, metadata.format, file.originalname);

    // metadata()는 헤더만 읽을 수 있으므로 실제 픽셀 디코딩까지 수행한다.
    await image.clone().raw().toBuffer();
  } catch (error) {
    if (error instanceof InvalidUploadedImageError) throw error;

    throw new InvalidUploadedImageError(
      "이미지가 손상되었거나 암호화되어 서버에서 열 수 없습니다.",
      file.originalname,
    );
  }
}

function getUploadedFiles(req: Request): MulterFile[] {
  if (req.file) return [req.file];
  if (Array.isArray(req.files)) return req.files;
  if (req.files) return Object.values(req.files).flat();
  return [];
}

async function removeFiles(files: MulterFile[]): Promise<void> {
  await Promise.all(files.map(async (file) => {
    if (!file.path) return;
    try {
      await fs.unlink(file.path);
    } catch (error: any) {
      if (error?.code !== "ENOENT") {
        console.error(`[ImageValidation] Failed to remove rejected upload ${file.path}:`, error);
      }
    }
  }));
}

export async function validateUploadedImages(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const files = getUploadedFiles(req);
  const imageFiles = files.filter(isImageUpload);

  try {
    // 요청당 최대 10개 이미지가 올 수 있으므로 디코딩 메모리가 겹치지 않게 순차 검증한다.
    for (const file of imageFiles) {
      await validateUploadedImage(file);
    }
    next();
  } catch (error) {
    await removeFiles(files);
    const invalidImage = error instanceof InvalidUploadedImageError ? error : undefined;

    res.status(422).json({
      message: invalidImage?.message ?? "업로드된 이미지를 검증할 수 없습니다.",
      code: "INVALID_IMAGE",
      filename: invalidImage?.filename,
    });
  }
}
