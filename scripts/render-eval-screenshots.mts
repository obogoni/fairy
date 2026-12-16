/**
 * Draws the screenshot cases' fake chats (FRY-44, SHOT-23) as `<name>.jpg` in the eval's
 * `screenshots/` folder, at the size the browser sends: 922 × 2048, JPEG quality 85. The JPEGs are
 * committed; run this only to change a case: `pnpm exec tsx scripts/render-eval-screenshots.mts`.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { type Chat, chats } from '../src/server/features/assistant/eval/screenshots/chats.js';
import { SCREENSHOTS_DIR } from '../src/server/features/assistant/eval/screenshots/load.js';

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (char) => `&#${String(char.charCodeAt(0))};`);

function page(chat: Chat): string {
  if (chat.document !== undefined) {
    return `<!doctype html><html><body style="margin:0;background:#fff;font-family:serif;padding:48px 32px">
${chat.document.map((line, index) => `<p style="font-size:${index === 0 ? '28px;font-weight:700;text-align:center' : '18px'}">${escape(line)}</p>`).join('\n')}
</body></html>`;
  }
  const bubbles = chat.bubbles
    .map(
      (bubble) =>
        `<div style="align-self:${bubble.me ? 'flex-end' : 'flex-start'};background:${bubble.me ? '#d9fdd3' : '#fff'};padding:8px 10px;border-radius:8px;max-width:75%;font-size:16px">${escape(bubble.text)}<div style="font-size:11px;color:#667;text-align:right">${bubble.time}</div></div>`,
    )
    .join('\n');
  return `<!doctype html><html><body style="margin:0;font-family:sans-serif;background:#efeae2">
<div style="background:#075e54;color:#fff;padding:14px 16px;display:flex;align-items:center;gap:12px">
<div style="width:40px;height:40px;border-radius:50%;background:#ccc"></div>
<div><div style="font-size:18px;font-weight:600">${escape(chat.header)}</div><div style="font-size:13px;opacity:.8">${escape(chat.subtitle)}</div></div></div>
<div style="padding:12px;display:flex;flex-direction:column;gap:8px">${bubbles}</div></body></html>`;
}

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 461, height: 1024 }, deviceScaleFactor: 2 });
for (const [name, chat] of Object.entries(chats)) {
  await tab.setContent(page(chat));
  writeFileSync(
    join(SCREENSHOTS_DIR, `${name}.jpg`),
    await tab.screenshot({ type: 'jpeg', quality: 85 }),
  );
}
await browser.close();
