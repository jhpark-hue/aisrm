const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
]);

const IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

export function isImageFile(file: File): boolean {
  if (IMAGE_MIME_TYPES.has(file.type.toLowerCase())) return true;

  const extension = file.name.split(".").pop()?.toLowerCase();
  return extension ? IMAGE_EXTENSIONS.has(extension) : false;
}

export async function isReadableImage(file: File): Promise<boolean> {
  if (!isImageFile(file) || file.size === 0) return false;

  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  image.src = objectUrl;

  try {
    if (typeof image.decode === "function") {
      await image.decode();
    } else {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Image decoding failed"));
      });
    }

    return image.naturalWidth > 0 && image.naturalHeight > 0;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function showUnreadableImageAlert(files: File[]): void {
  const names = files.map((file) => `• ${file.name}`).join("\n");
  window.alert(
    `암호화되었거나 열 수 없는 이미지 파일은 첨부할 수 없습니다.\n\n${names}\n\n` +
      "이미지 암호화를 해제하거나 PNG/JPG/GIF/WebP 파일로 다시 저장한 후 첨부해 주세요.",
  );
}
