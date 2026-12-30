/** Shrink a photo before upload. Drawing it again also drops the location data a camera stores. */
export async function compressImage(file, maxSide = 1280, quality = 0.8) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, file.type, quality));
  if (!blob) throw new Error('The photo could not be processed');
  return new File([blob], file.name, { type: file.type, lastModified: Date.now() });
}
