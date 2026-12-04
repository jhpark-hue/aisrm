import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { Express } from "express";
import sharp from "sharp";
import {
  InvalidUploadedImageError,
  validateUploadedImage,
  validateUploadedImages,
} from "./imageUploadValidation";

type MulterFile = Express.Multer.File;

async function createAnimatedImage(format: "gif" | "webp"): Promise<Buffer> {
  const width = 24;
  const pageHeight = 24;
  const pages = 2;
  const pixels = Buffer.alloc(width * pageHeight * pages * 3);

  for (let index = 0; index < pixels.length; index += 3) {
    const onSecondFrame = index >= width * pageHeight * 3;
    pixels[index] = onSecondFrame ? (index % 251) : 230;
    pixels[index + 1] = onSecondFrame ? ((index * 3) % 251) : 40;
    pixels[index + 2] = onSecondFrame ? ((index * 7) % 251) : 80;
  }

  const image = sharp(pixels, {
    raw: {
      width,
      height: pageHeight * pages,
      channels: 3,
      pageHeight,
    },
  });

  return format === "gif"
    ? image.gif({ loop: 0, delay: [50, 50] }).toBuffer()
    : image.webp({ loop: 0, delay: [50, 50] }).toBuffer();
}

async function withUpload(
  name: string,
  content: Buffer,
  callback: (file: MulterFile) => Promise<void>,
): Promise<void> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "image-validation-"));
  const filePath = path.join(directory, name);
  await fs.writeFile(filePath, content);

  const file = {
    fieldname: "attachments",
    originalname: name,
    encoding: "7bit",
    mimetype: "image/png",
    destination: directory,
    filename: name,
    path: filePath,
    size: content.length,
    stream: undefined as never,
    buffer: undefined as never,
  };

  try {
    await callback(file);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

for (const format of ["png", "jpeg", "gif", "webp"] as const) {
  test(`accepts a decodable ${format} image`, async () => {
    const content = await sharp({
      create: {
        width: 2,
        height: 2,
        channels: 3,
        background: "#3578e5",
      },
    }).toFormat(format).toBuffer();

    await withUpload(`valid.${format === "jpeg" ? "jpg" : format}`, content, async (file) => {
      await assert.doesNotReject(validateUploadedImage(file));
    });
  });
}

test("rejects a non-image disguised with a PNG name and MIME type", async () => {
  await withUpload("disguised.png", Buffer.from("this is not an image"), async (file) => {
    await assert.rejects(validateUploadedImage(file), InvalidUploadedImageError);
  });
});

test("rejects an image with valid header bytes but truncated pixel data", async () => {
  const valid = await sharp({
    create: {
      width: 20,
      height: 20,
      channels: 3,
      background: "#ff0000",
    },
  }).png().toBuffer();
  const truncated = valid.subarray(0, Math.floor(valid.length * 0.55));

  await withUpload("truncated.png", truncated, async (file) => {
    await assert.rejects(validateUploadedImage(file), InvalidUploadedImageError);
  });
});

for (const format of ["gif", "webp"] as const) {
  test(`decodes every frame of an animated ${format}`, async () => {
    const animated = await createAnimatedImage(format);

    await withUpload(`animated.${format}`, animated, async (file) => {
      await assert.doesNotReject(validateUploadedImage(file));
    });
  });

  test(`rejects an animated ${format} with a truncated later frame`, async () => {
    const animated = await createAnimatedImage(format);
    const truncated = animated.subarray(0, Math.floor(animated.length * 0.72));

    await withUpload(`truncated-animated.${format}`, truncated, async (file) => {
      await assert.rejects(validateUploadedImage(file), InvalidUploadedImageError);
    });
  });
}

test("deletes every file in a rejected request and returns a clear 422 response", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "image-validation-cleanup-"));
  const invalidPath = path.join(directory, "invalid.png");
  const otherPath = path.join(directory, "other.png");
  await Promise.all([
    fs.writeFile(invalidPath, "not an image"),
    fs.writeFile(otherPath, "also not an image"),
  ]);

  const makeFile = (filePath: string): MulterFile => ({
    fieldname: "attachments",
    originalname: path.basename(filePath),
    encoding: "7bit",
    mimetype: "image/png",
    destination: directory,
    filename: path.basename(filePath),
    path: filePath,
    size: 12,
    stream: undefined as never,
    buffer: undefined as never,
  });
  const req = { files: [makeFile(invalidPath), makeFile(otherPath)] };
  let statusCode: number | undefined;
  let responseBody: any;
  let nextCalled = false;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: any) {
      responseBody = body;
      return this;
    },
  };

  try {
    await validateUploadedImages(
      req as any,
      res as any,
      () => { nextCalled = true; },
    );

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 422);
    assert.equal(responseBody.code, "INVALID_IMAGE");
    await assert.rejects(fs.access(invalidPath));
    await assert.rejects(fs.access(otherPath));
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});