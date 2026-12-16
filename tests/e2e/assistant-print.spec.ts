import { open } from './agenda-support.js';
import { assistantMonday, bar, conversation, stubTurns } from './assistant-support.js';
import { EXIF_MARKER, jpegSize, photoWithExif, pick } from './print-support.js';
import { expect, phoneOnly, test } from './support.js';

const HELP = 'O nome no topo da conversa vira o nome do paciente. Você confere antes de salvar.';

/** Opens the phone's box and attaches `buffer` as `name` with "Anexar print". */
async function attachOnPhone(page: Parameters<typeof open>[0], buffer: Buffer, name: string) {
  await open(page);
  await bar(page).click();
  await pick(page, page.getByRole('button', { name: 'Anexar print' }), {
    name,
    mimeType: 'image/jpeg',
    buffer,
  });
}

test('SHOT-11 a picked image shows the attach sheet of capture 14', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  await stubTurns(page, 'nothing');
  await attachOnPhone(page, await photoWithExif(page, 1_080, 2_400), 'print-conversa.jpg');

  const sheet = conversation(page);
  await expect(sheet.getByRole('heading', { name: 'Assistente' })).toBeVisible();
  await expect(sheet.getByText('Print anexado', { exact: true })).toBeVisible();
  await expect(sheet.getByRole('img', { name: 'Print anexado' })).toBeVisible();
  await expect(sheet.getByText('print-conversa.jpg', { exact: true })).toBeVisible();
  await expect(sheet.getByText(HELP, { exact: true })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Remover' })).toBeVisible();
  const note = sheet.getByLabel('Quer acrescentar algo? (opcional)');
  await expect(note).toBeVisible();
  await expect(note).toHaveAttribute('placeholder', 'Ex.: é para a filha dela');
  await expect(sheet.getByRole('button', { name: 'Ler print' })).toBeEnabled();
});

test('SHOT-14 "Ler print" sends one turn with the image and the note', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await attachOnPhone(page, await photoWithExif(page, 1_080, 2_400), 'print-conversa.jpg');

  await conversation(page)
    .getByLabel('Quer acrescentar algo? (opcional)')
    .fill('é para a filha dela');
  await conversation(page).getByRole('button', { name: 'Ler print' }).click();

  await expect.poll(() => turns.requests.length).toBe(1);
  expect(turns.refused).toEqual([]);
  const [sent] = turns.requests;
  expect(sent?.transcript).toEqual([]);
  expect(sent?.message).toEqual({
    image: { mediaType: 'image/jpeg', data: expect.stringMatching(/^\/9j\//) as unknown },
    text: 'é para a filha dela',
  });
});

test('SHOT-14 a print with a blank note sends the image alone', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await attachOnPhone(page, await photoWithExif(page, 1_080, 2_400), 'print-conversa.jpg');

  await conversation(page).getByLabel('Quer acrescentar algo? (opcional)').fill('   ');
  await conversation(page).getByRole('button', { name: 'Ler print' }).click();

  await expect.poll(() => turns.requests.length).toBe(1);
  expect(Object.keys(turns.requests[0]?.message ?? {})).toEqual(['image']);
});

test('SHOT-10 the image sent is a JPEG of at most 2,048 px, under 2 MB, with no metadata', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  const photo = await photoWithExif(page, 3_000, 4_000);
  expect(photo.includes(Buffer.from('Exif\0\0', 'latin1'))).toBe(true);
  await attachOnPhone(page, photo, 'IMG_2041.jpg');
  await conversation(page).getByRole('button', { name: 'Ler print' }).click();

  await expect.poll(() => turns.requests.length).toBe(1);
  const message = turns.requests[0]?.message;
  const data = message !== undefined && 'image' in message ? message.image.data : '';
  const sent = Buffer.from(data, 'base64');
  expect([sent[0], sent[1], sent[2]]).toEqual([0xff, 0xd8, 0xff]);
  expect(sent.length).toBeLessThan(2_000_000);
  expect(jpegSize(sent)).toEqual({ width: 1_536, height: 2_048 });
  expect(sent.includes(Buffer.from('Exif\0\0', 'latin1'))).toBe(false);
  expect(sent.includes(Buffer.from(EXIF_MARKER, 'latin1'))).toBe(false);
});

test('SHOT-07 the thread shows "Print anexado", the thumbnail and the note; the thumbnail does nothing', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  await stubTurns(page, { question: 'patientName' });
  await attachOnPhone(page, await photoWithExif(page, 1_080, 2_400), 'print-conversa.jpg');
  await conversation(page)
    .getByLabel('Quer acrescentar algo? (opcional)')
    .fill('é para a filha dela');
  await conversation(page).getByRole('button', { name: 'Ler print' }).click();

  const thread = conversation(page).locator('.thread');
  await expect(thread.getByText('Qual o nome do paciente?')).toBeVisible();
  await expect(thread.getByText('Print anexado', { exact: true })).toBeVisible();
  const thumbnail = thread.getByRole('img', { name: 'Print anexado' });
  await expect(thumbnail).toBeVisible();
  // The thumbnail shows the JPEG that was sent, drawn by the browser.
  expect(await thumbnail.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(2_048);
  await expect(thread.getByText('é para a filha dela', { exact: true })).toBeVisible();

  const url = page.url();
  await thumbnail.click();
  expect(page.url()).toBe(url);
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(thread.getByText('Qual o nome do paciente?')).toBeVisible();
});
