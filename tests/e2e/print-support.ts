import type { Page } from '@playwright/test';

/** A marker written inside the fixture's EXIF block: no byte of it may reach the request. */
export const EXIF_MARKER = 'GPS-FAKE-23.5505S-46.6333W';

/**
 * A photo-sized JPEG, `width` × `height`, drawn by the page itself (a fake chat header and a few
 * bubbles), with an EXIF block holding `EXIF_MARKER` spliced in after its first marker, as a phone
 * camera writes one.
 */
export async function photoWithExif(page: Page, width = 3_000, height = 4_000): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    ({ w, h }) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext('2d');
      if (context === null) {
        return '';
      }
      context.fillStyle = '#efeae2';
      context.fillRect(0, 0, w, h);
      context.fillStyle = '#075e54';
      context.fillRect(0, 0, w, h / 12);
      context.fillStyle = '#ffffff';
      context.font = `bold ${String(h / 30)}px sans-serif`;
      context.fillText('Juliana Rocha', w / 8, h / 18);
      context.fillRect(w / 20, h / 8, w / 2, h / 16);
      return canvas.toDataURL('image/jpeg', 0.9);
    },
    { w: width, h: height },
  );
  const jpeg = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  // APP1 "Exif": a little-endian TIFF header with an empty first directory, then the marker.
  const tiff = Buffer.concat([
    Buffer.from('II*\0', 'latin1'),
    Buffer.from([8, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    Buffer.from(EXIF_MARKER, 'latin1'),
  ]);
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(payload.length + 2);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), length, payload]);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}

/** A JPEG's width and height, read from its first start-of-frame marker. */
export function jpegSize(bytes: Buffer): { width: number; height: number } {
  let at = 2;
  while (at < bytes.length) {
    const marker = bytes[at + 1] ?? 0;
    const length = bytes.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + length;
  }
  throw new Error('no start-of-frame marker');
}

/** Picks `file` in the chooser the click on `control` opens. */
export async function pick(
  page: Page,
  control: { click: () => Promise<void> },
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await control.click();
  await (await chooser).setFiles(file);
}

/**
 * Dispatches `type` ("paste" or "drop") on `selector` carrying `bytes` as a file, as the browser
 * does for Ctrl+V of a copied image or a file dropped from the desktop. `name` is the file's name;
 * a copied image's own is "image.png".
 */
export async function sendFileEvent(
  page: Page,
  selector: string,
  type: 'paste' | 'drop',
  bytes: Buffer,
  name: string,
): Promise<void> {
  await page.evaluate(
    ({ selector, type, data, name }) => {
      const binary = atob(data);
      const array = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([array], name, { type: 'image/jpeg' }));
      const target = document.querySelector(selector);
      if (target === null) {
        throw new Error(`no ${selector}`);
      }
      if (type === 'paste') {
        target.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }),
        );
      } else {
        target.dispatchEvent(
          new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }),
        );
        target.dispatchEvent(
          new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }),
        );
      }
    },
    { selector, type, data: bytes.toString('base64'), name },
  );
}
