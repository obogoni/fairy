import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Screenshot } from '../../../../../shared/assistant.js';
import type { ScreenshotName } from './chats.js';

/** Where the screenshot cases' JPEGs are, from the repository's root, where the eval runs. */
export const SCREENSHOTS_DIR = 'src/server/features/assistant/eval/screenshots';

/** A screenshot case's committed JPEG, as the browser sends it in a turn. */
export function loadScreenshot(name: ScreenshotName): Screenshot {
  const bytes = readFileSync(join(SCREENSHOTS_DIR, `${name}.jpg`));
  return { mediaType: 'image/jpeg', data: bytes.toString('base64') };
}
