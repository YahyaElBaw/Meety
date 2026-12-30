export async function compressImageFile(
  file: File,
  maxDimension = 1600,
): Promise<Blob> {
  const imageBitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    maxDimension / Math.max(imageBitmap.width, imageBitmap.height),
  );
  const width = Math.max(1, Math.round(imageBitmap.width * scale));
  const height = Math.max(1, Math.round(imageBitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    imageBitmap.close();
    return file;
  }

  ctx.drawImage(imageBitmap, 0, 0, width, height);
  imageBitmap.close();

  return new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (blob) => {
        resolve(blob ?? file);
      },
      'image/jpeg',
      0.85,
    );
  });
}

export function compressAvatarImage(file: File): Promise<Blob> {
  return compressImageFile(file, 512);
}
