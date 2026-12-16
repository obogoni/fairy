import { SCREENSHOT_BYTES_MAX, type Screenshot } from '../../shared/assistant.js';

/** A screenshot ready to send, held in the tab's memory only (D2, SHOT-12). */
export interface Attachment {
  /** The file's own name, or "print-colado.png" for one pasted or dropped without a name. */
  name: string;
  screenshot: Screenshot;
  /** An object URL of the JPEG sent, for the thumbnails. Revoked when the attachment goes. */
  previewUrl: string;
}

/** The longest edge sent: under the model's 2,576 px, so Anthropic does not resize it again. */
const LONG_EDGE_MAX = 2_048;

/** Tried in order; the first under `SCREENSHOT_BYTES_MAX` is sent (SHOT-10). */
const QUALITIES = [0.85, 0.7, 0.5];

/** The name a pasted or dropped image gets when it has none. */
export const PASTED_NAME = 'print-colado.png';

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      resolve(url.slice(url.indexOf(',') + 1));
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('read failed'));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Any image the dentist attaches, redrawn as a JPEG of at most 2,048 px on its long edge and under
 * 2 MB (SHOT-10). Always redrawn, even when small enough: only the pixels go, never the file's own
 * bytes and their metadata (location, device, time taken). `'unreadable'` when the browser cannot
 * decode it or it stays too large (SHOT-29).
 */
export async function reduceImage(file: Blob, name?: string): Promise<Attachment | 'unreadable'> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return 'unreadable';
  }
  const scale = Math.min(1, LONG_EDGE_MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (context === null) {
    bitmap.close();
    return 'unreadable';
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of QUALITIES) {
    const jpeg = await toJpeg(canvas, quality);
    if (jpeg !== null && jpeg.size < SCREENSHOT_BYTES_MAX) {
      return {
        name: name === undefined || name === '' ? PASTED_NAME : name,
        screenshot: { mediaType: 'image/jpeg', data: await toBase64(jpeg) },
        previewUrl: URL.createObjectURL(jpeg),
      };
    }
  }
  return 'unreadable';
}
