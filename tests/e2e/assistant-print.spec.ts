import { open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  conversation,
  replyBox,
  replySend,
  stubTurns,
} from './assistant-support.js';
import { EXIF_MARKER, jpegSize, photoWithExif, pick, sendFileEvent } from './print-support.js';
import { desktopOnly, expect, isDesktop, phoneOnly, test } from './support.js';

const HELP = 'O nome no topo da conversa vira o nome do paciente. Você confere antes de salvar.';

/** Opens the phone's box and attaches `buffer` as `name` with "Anexar print". */
async function attachOnPhone(page: Parameters<typeof open>[0], buffer: Buffer, name: string) {
  await open(page);
  await bar(page).click();
  await pick(page, conversation(page).getByRole('button', { name: 'Anexar print' }), {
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

const PASTED = 'Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h.';

/** A fake chat print, 1080 × 2400, as a phone takes it. */
const chatPrint = async (page: Parameters<typeof open>[0], name = 'print-conversa.jpg') => ({
  name,
  mimeType: 'image/jpeg',
  buffer: await photoWithExif(page, 1_080, 2_400),
});

test('SHOT-08 the image button on the bar of Hoje and Semana opens the picker and the attach sheet', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  await stubTurns(page, 'nothing');
  for (const path of ['/', '/semana']) {
    await open(page, path);
    const button = page.locator('.assist-bar').getByRole('button', { name: 'Anexar print' });
    await expect(button).toBeVisible();
    await pick(page, button, await chatPrint(page));
    const sheet = conversation(page);
    await expect(sheet.getByRole('img', { name: 'Print anexado' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Ler print' })).toBeEnabled();
    await sheet.getByRole('button', { name: 'Fechar' }).click();
    await expect(sheet).toHaveCount(0);
  }
});

test('SHOT-08 "Anexar print" in the open box opens the picker', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  await stubTurns(page, 'nothing');
  await open(page);
  await bar(page).click();
  const chooser = page.waitForEvent('filechooser');
  await conversation(page).getByRole('button', { name: 'Anexar print' }).click();
  const opened = await chooser;
  expect(opened.isMultiple()).toBe(false);
  expect(await opened.element().getAttribute('accept')).toBe('image/*');
});

test('SHOT-13 "Remover" drops the print and shows the open box, keeping the note', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await attachOnPhone(page, (await chatPrint(page)).buffer, 'print-conversa.jpg');
  const sheet = conversation(page);
  await sheet.getByLabel('Quer acrescentar algo? (opcional)').fill('é para a filha dela');

  await sheet.getByRole('button', { name: 'Remover' }).click();

  await expect(sheet.getByRole('img', { name: 'Print anexado' })).toHaveCount(0);
  const box = sheet.getByLabel('O que você quer agendar, mudar ou cancelar?');
  await expect(box).toHaveValue('é para a filha dela');
  await expect(sheet.getByRole('button', { name: 'Anexar print' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect.poll(() => turns.requests.length).toBe(1);
  expect(turns.requests[0]?.message).toEqual({ text: 'é para a filha dela' });
});

test('SHOT-24 "Print" beside a pasted message attaches a print, the pasted text as its note', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await open(page);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((value) => navigator.clipboard.writeText(value), PASTED);
  await bar(page).click();
  const sheet = conversation(page);
  await sheet.getByRole('button', { name: 'Colar mensagem' }).click();

  await pick(
    page,
    sheet.getByRole('button', { name: 'Print', exact: true }),
    await chatPrint(page),
  );

  await expect(sheet.getByRole('img', { name: 'Print anexado' })).toBeVisible();
  await expect(sheet.getByLabel('Quer acrescentar algo? (opcional)')).toHaveValue(PASTED);
  await sheet.getByRole('button', { name: 'Ler print' }).click();
  await expect.poll(() => turns.requests.length).toBe(1);
  expect(turns.requests[0]?.message).toMatchObject({ text: PASTED });
  expect(Object.keys(turns.requests[0]?.message ?? {}).sort()).toEqual(['image', 'text']);
});

test("SHOT-15 under a question the reply box's image button attaches a print sent with the reply", async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await open(page);
  await bar(page).click();
  const sheet = conversation(page);
  await sheet
    .getByLabel('O que você quer agendar, mudar ou cancelar?')
    .fill('marcar quinta às 15h');
  await sheet.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(sheet.getByText('Qual o nome do paciente?')).toBeVisible();

  const button = sheet.locator('.reply').getByRole('button', { name: 'Anexar print' });
  await pick(page, button, await chatPrint(page, 'outro-print.jpg'));
  await expect(sheet.locator('.reply').getByText('outro-print.jpg')).toBeVisible();
  await replyBox(page).fill('é ela');
  await replySend(page).click();

  await expect.poll(() => turns.requests.length).toBe(2);
  const second = turns.requests[1];
  expect(second?.transcript).toHaveLength(2);
  expect(second?.message).toMatchObject({ text: 'é ela' });
  expect(Object.keys(second?.message ?? {}).sort()).toEqual(['image', 'text']);
  await expect(sheet.locator('.thread').getByRole('img', { name: 'Print anexado' })).toHaveCount(1);
});

test('SHOT-09 once the conversation holds 2 prints no control attaches another', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await attachOnPhone(page, (await chatPrint(page)).buffer, 'print-conversa.jpg');
  const sheet = conversation(page);
  await sheet.getByRole('button', { name: 'Ler print' }).click();
  await expect(sheet.getByText('Qual o nome do paciente?')).toBeVisible();

  // One print held: the reply box still offers a second.
  const replyImage = sheet.locator('.reply').getByRole('button', { name: 'Anexar print' });
  await pick(page, replyImage, await chatPrint(page, 'segundo.jpg'));
  await expect(sheet.locator('.reply').getByText('segundo.jpg')).toBeVisible();
  await replySend(page).click();
  await expect.poll(() => turns.requests.length).toBe(2);
  await expect(sheet.locator('.thread').getByRole('img', { name: 'Print anexado' })).toHaveCount(2);

  // Two held: no control in the sheet or on the bar attaches a third.
  await expect(sheet.getByRole('button', { name: /print/i })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Fechar' }).click();
  // Closing ends the conversation; a conversation kept open never shows the bar's button.
  await expect(
    page.locator('.assist-bar').getByRole('button', { name: 'Anexar print' }),
  ).toBeVisible();
});

const DESKTOP_HELP =
  'Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente ou um print com Ctrl+V.';
const DESKTOP_NOTE = 'O nome no topo da conversa vira o nome do paciente.';
const deskBox = (page: Parameters<typeof open>[0]) => page.getByLabel('Pedido ao assistente');
const deskChip = (page: Parameters<typeof open>[0]) => page.locator('.desk-assist__chip');

/** The bar of capture 32: the chip with its name and "×", the note's placeholder, "Ler print". */
async function expectAttachedOnDesktop(page: Parameters<typeof open>[0], name: string) {
  await expect(deskChip(page).getByRole('img', { name: 'Print anexado' })).toBeVisible();
  await expect(deskChip(page).getByText(name, { exact: true })).toBeVisible();
  await expect(deskChip(page).getByRole('button', { name: 'Remover print' })).toBeVisible();
  await expect(deskBox(page)).toHaveAttribute('placeholder', DESKTOP_NOTE);
  await expect(page.getByRole('button', { name: 'Ler print' })).toBeEnabled();
}

test('SHOT-25 the desktop bar shows the image button and the help line with Ctrl+V', async ({
  page,
}) => {
  desktopOnly();
  await assistantMonday(page);
  await open(page);
  await expect(
    page.locator('.desk-assist').getByRole('button', { name: 'Anexar print' }),
  ).toBeVisible();
  await deskBox(page).focus();
  await expect(page.getByText(DESKTOP_HELP, { exact: true })).toBeVisible();
});

test('SHOT-26 the image button, Ctrl+V and a drop each attach a print to the desktop bar', async ({
  page,
}) => {
  desktopOnly();
  await assistantMonday(page);
  await stubTurns(page, 'nothing');
  await open(page);
  const print = await photoWithExif(page, 1_080, 2_400);

  await pick(page, page.locator('.desk-assist').getByRole('button', { name: 'Anexar print' }), {
    name: 'print-conversa.jpg',
    mimeType: 'image/jpeg',
    buffer: print,
  });
  await expectAttachedOnDesktop(page, 'print-conversa.jpg');
  await deskChip(page).getByRole('button', { name: 'Remover print' }).click();

  // Ctrl+V of a copied image: it has no name of its own.
  await deskBox(page).focus();
  await sendFileEvent(page, '#pedido-mesa', 'paste', print, 'image.png');
  await expectAttachedOnDesktop(page, 'print-colado.png');
  await expect(deskBox(page)).toHaveValue('');
  await deskChip(page).getByRole('button', { name: 'Remover print' }).click();

  // A file dropped on the bar keeps its name.
  await sendFileEvent(page, '.desk-assist__bar', 'drop', print, 'conversa-juliana.jpg');
  await expectAttachedOnDesktop(page, 'conversa-juliana.jpg');
});

test('SHOT-27 the chip\'s "×" drops the print and shows the bar of capture 21, keeping the text', async ({
  page,
}) => {
  desktopOnly();
  await assistantMonday(page);
  await open(page);
  await sendFileEvent(
    page,
    '#pedido-mesa',
    'paste',
    await photoWithExif(page, 1_080, 2_400),
    'image.png',
  );
  await expectAttachedOnDesktop(page, 'print-colado.png');
  await deskBox(page).fill('é para a filha dela');

  await deskChip(page).getByRole('button', { name: 'Remover print' }).click();

  await expect(deskChip(page)).toHaveCount(0);
  await expect(deskBox(page)).toHaveValue('é para a filha dela');
  await expect(deskBox(page)).toHaveAttribute(
    'placeholder',
    'Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro',
  );
  await expect(page.getByRole('button', { name: 'Enviar', exact: true })).toBeEnabled();
});

test('SHOT-28 "Ler print" or Enter sends the print and opens the panel showing it', async ({
  page,
}) => {
  desktopOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' });
  await open(page);
  const print = await photoWithExif(page, 1_080, 2_400);

  // Enter in the note.
  await sendFileEvent(page, '#pedido-mesa', 'paste', print, 'image.png');
  await expectAttachedOnDesktop(page, 'print-colado.png');
  await deskBox(page).fill('é para a filha dela');
  await deskBox(page).press('Enter');
  await expect.poll(() => turns.requests.length).toBe(1);
  expect(turns.requests[0]?.message).toMatchObject({ text: 'é para a filha dela' });
  expect(Object.keys(turns.requests[0]?.message ?? {}).sort()).toEqual(['image', 'text']);
  const panel = conversation(page);
  await expect(panel.getByText('Print anexado', { exact: true })).toBeVisible();
  await expect(panel.getByRole('img', { name: 'Print anexado' })).toBeVisible();
  await expect(panel.getByText('é para a filha dela', { exact: true })).toBeVisible();
  await expect(deskChip(page)).toHaveCount(0);
  await panel.getByRole('button', { name: 'Fechar' }).click();

  // "Ler print", with no note.
  await sendFileEvent(page, '.desk-assist__bar', 'drop', print, 'conversa.jpg');
  await expectAttachedOnDesktop(page, 'conversa.jpg');
  await page.getByRole('button', { name: 'Ler print' }).click();
  await expect.poll(() => turns.requests.length).toBe(2);
  expect(Object.keys(turns.requests[1]?.message ?? {})).toEqual(['image']);
  await expect(conversation(page).getByRole('img', { name: 'Print anexado' })).toBeVisible();
});

const UNREADABLE = 'Não consegui abrir essa imagem. Tente outro print.';

test('SHOT-29 an image the browser cannot open attaches nothing and says so', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page, 'nothing');
  await open(page);
  const broken = {
    name: 'quebrado.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('não é imagem'),
  };
  if (isDesktop()) {
    await sendFileEvent(page, '.desk-assist__bar', 'drop', broken.buffer, broken.name);
    await expect(page.getByRole('alert').filter({ hasText: UNREADABLE })).toBeVisible();
    await expect(deskChip(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Enviar', exact: true })).toBeVisible();
  } else {
    await bar(page).click();
    const sheet = conversation(page);
    await pick(page, sheet.getByRole('button', { name: 'Anexar print' }), broken);
    await expect(sheet.getByRole('alert').filter({ hasText: UNREADABLE })).toBeVisible();
    await expect(sheet.getByRole('img', { name: 'Print anexado' })).toHaveCount(0);
    await expect(sheet.getByRole('button', { name: 'Ler print' })).toHaveCount(0);
    // A readable one afterwards attaches as usual, and the line goes.
    await pick(page, sheet.getByRole('button', { name: 'Anexar print' }), await chatPrint(page));
    await expect(sheet.getByRole('img', { name: 'Print anexado' })).toBeVisible();
    await expect(sheet.getByText(UNREADABLE)).toHaveCount(0);
  }
  expect(turns.requests).toEqual([]);
});

test('SHOT-19 an unavailable or capped turn keeps the print, and "Tentar de novo" sends it again', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { status: 503 }, { question: 'patientName' });
  await attachOnPhone(page, (await chatPrint(page)).buffer, 'print-conversa.jpg');
  const sheet = conversation(page);
  await sheet.getByLabel('Quer acrescentar algo? (opcional)').fill('é para a filha dela');
  await sheet.getByRole('button', { name: 'Ler print' }).click();

  await expect(sheet.getByText('O assistente não está disponível agora.')).toBeVisible();
  await expect(sheet.locator('.thread').getByRole('img', { name: 'Print anexado' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Agendar pelo formulário' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect.poll(() => turns.requests.length).toBe(2);
  expect(turns.requests[1]).toEqual(turns.requests[0]);
  await expect(sheet.getByText('Qual o nome do paciente?')).toBeVisible();
  await sheet.getByRole('button', { name: 'Fechar' }).click();

  // The daily cap: the print stays in the conversation, with the form at hand.
  turns.answer({ status: 429 });
  await attachOnPhone(page, (await chatPrint(page)).buffer, 'print-conversa.jpg');
  await conversation(page).getByRole('button', { name: 'Ler print' }).click();
  await expect(
    conversation(page).getByText('O assistente já leu muitos pedidos hoje.'),
  ).toBeVisible();
  await expect(
    conversation(page).locator('.thread').getByRole('img', { name: 'Print anexado' }),
  ).toBeVisible();
  await expect(
    conversation(page).getByRole('button', { name: 'Agendar pelo formulário' }),
  ).toBeVisible();
});

test('SHOT-12 a print is kept in no storage of the tab', async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' }, { proposal: pedro });
  await attachOnPhone(page, (await chatPrint(page)).buffer, 'print-conversa.jpg');
  await conversation(page).getByRole('button', { name: 'Ler print' }).click();
  await expect(conversation(page).getByText('Qual o nome do paciente?')).toBeVisible();
  const message = turns.requests[0]?.message;
  const data = message !== undefined && 'image' in message ? message.image.data : '';
  expect(data.length).toBeGreaterThan(1_000);

  const kept = () =>
    page.evaluate(async () => ({
      stores: [sessionStorage, localStorage]
        .flatMap((store) => Object.keys(store).map((key) => `${key}=${store.getItem(key) ?? ''}`))
        .join('\n'),
      databases: (await indexedDB.databases()).map((each) => each.name ?? ''),
      caches: await caches.keys(),
    }));
  for (const stage of ['asking', 'proposed']) {
    const now = await kept();
    expect(now.stores, stage).not.toContain(data.slice(100, 160));
    expect(now.stores, stage).not.toContain('print-conversa.jpg');
    expect(now.databases, stage).toEqual([]);
    expect(now.caches, stage).toEqual([]);
    if (stage === 'asking') {
      await replyBox(page).fill('Pedro Martins');
      await replySend(page).click();
      await expect(page).toHaveURL(/\/agendar$/);
      await expect
        .poll(() => page.evaluate(() => sessionStorage.getItem('fairy.booking-draft')))
        .not.toBeNull();
    }
  }
});
