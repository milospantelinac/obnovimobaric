import { ACCEPTED_IMAGE_TYPES, LIMITS } from '@obnovimo/shared';

/** The server keeps 1600 pixels, so this loses nothing that anybody would see. */
const LONGEST_SIDE = 2400;
const SMALL_ENOUGH = 1_500_000;

const isAccepted = (type: string): boolean =>
  (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type);

/**
 * A photograph from a phone can have 8 MB, which takes minutes on a weak connection. It is made
 * smaller before it is sent, and that also leaves its GPS position on the phone. If the browser
 * can't do it, the original is sent and the server does the same work.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  if (isAccepted(file.type) && file.size <= SMALL_ENOUGH) return file;
  const smaller = await shrink(file).catch(() => null);
  if (smaller && (smaller.size < file.size || !isAccepted(file.type))) return smaller;
  return file;
}

/** Says in advance what the server would refuse, so that nobody waits for an upload in vain. */
export function photoProblem(photo: Blob): string | null {
  if (!isAccepted(photo.type)) {
    return 'Ovaj fajl ne možemo da otvorimo. Izaberite fotografiju u formatu JPG, PNG ili WebP.';
  }
  if (photo.size > LIMITS.imageBytes) {
    return `Fotografija je prevelika. Najveća dozvoljena veličina je ${LIMITS.imageBytes / 1024 / 1024} MB.`;
  }
  return null;
}

async function shrink(file: File): Promise<Blob | null> {
  if (!canReadCanvas()) return null;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext('2d');
  if (!context) return null;
  // JPEG has no transparency. Without this, transparent parts would become black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
}

/** With some privacy settings a canvas answers with noise instead of the picture. */
function canReadCanvas(): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d');
  if (!context) return false;
  context.fillStyle = '#123456';
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return red === 0x12 && green === 0x34 && blue === 0x56;
}
