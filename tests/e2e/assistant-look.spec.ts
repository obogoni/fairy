import { open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  conversation,
  replyBox,
  requestBox,
  sendRequest,
  stubTurns,
} from './assistant-support.js';
import { desktopOnly, expect, phoneOnly, test } from './support.js';

// What the screenshots cannot show of the assistant's look: a focused box, a hovered control,
// how its layers stack (FRY-84).

test('the desktop bar keeps its padding when focused', async ({ page }) => {
  desktopOnly();
  await assistantMonday(page);
  await open(page);

  const box = requestBox(page);
  await expect(box).toHaveCSS('padding', '12px 16px');
  await box.focus();
  await expect(box).toHaveCSS('border-top-width', '2px');
  await expect(box).toHaveCSS('border-top-color', 'rgb(124, 92, 255)');
  await expect(box).toHaveCSS('outline-style', 'none');
  await expect(box).toHaveCSS('padding', '12px 16px');
});

test('the phone bar sits over the agenda, and its plus stays índigo under the pointer', async ({
  page,
}) => {
  phoneOnly();
  await assistantMonday(page);
  await open(page);

  await expect(bar(page).locator('..')).toHaveCSS('position', 'fixed');
  await expect(bar(page).locator('..')).toHaveCSS('z-index', '10');
  const plus = page.getByRole('link', { name: 'Agendar', exact: true });
  await plus.hover();
  await expect(plus).toHaveCSS('background-color', 'rgb(42, 30, 92)');
  await expect(plus).toHaveCSS('color', 'rgb(255, 255, 255)');
});

test('the phone sheet stacks over the page and stops 112 px from the top', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  await stubTurns(page, { question: 'patientName' });
  await page.setViewportSize({ width: 390, height: 1000 });
  await sendRequest(page, 'Marcar quinta às 15h no Odonto Centro');

  const sheet = conversation(page);
  await expect(sheet.locator('..')).toHaveCSS('z-index', '30');
  await expect(sheet.locator('..')).toHaveCSS('position', 'fixed');
  await expect(sheet.locator('xpath=preceding-sibling::div')).toHaveCSS(
    'background-color',
    'rgba(42, 30, 92, 0.45)',
  );
  // Under a question the sheet starts 112 px down, and is never taller than 732 px.
  expect(await sheet.boundingBox()).toMatchObject({ y: 112, height: 732 });
  await page.setViewportSize({ width: 390, height: 700 });
  expect(await sheet.boundingBox()).toMatchObject({ y: 112, height: 588 });
});

test('the reading dots blink one after the other, and stay still for reduced motion', async ({
  page,
}) => {
  await assistantMonday(page);
  await stubTurns(page, { held: { question: 'workplaceId' } });
  await sendRequest(page, 'Marcar Pedro Martins quinta às 15h');

  const dots = conversation(page).getByTestId('reading-dots').locator('span');
  await expect(dots).toHaveCount(3);
  for (const [index, delay] of ['0s', '0.2s', '0.4s'].entries()) {
    await expect(dots.nth(index)).toHaveCSS('animation-name', 'blink');
    await expect(dots.nth(index)).toHaveCSS('animation-duration', '1.2s');
    await expect(dots.nth(index)).toHaveCSS('animation-delay', delay);
    await expect(dots.nth(index)).toHaveCSS('animation-iteration-count', 'infinite');
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const index of [0, 1, 2]) {
    await expect(dots.nth(index)).toHaveCSS('animation-name', 'none');
    await expect(dots.nth(index)).toHaveCSS('opacity', '0.6');
  }
});

test('the reply box keeps its padding when focused', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { question: 'patientName' });
  await sendRequest(page, 'Marcar quinta às 15h no Odonto Centro');

  const box = replyBox(page);
  await expect(box).toHaveCSS('padding', '0px 16px');
  await box.focus();
  await expect(box).toHaveCSS('border-top-width', '2px');
  await expect(box).toHaveCSS('border-top-color', 'rgb(124, 92, 255)');
  await expect(box).toHaveCSS('outline-style', 'none');
  await expect(box).toHaveCSS('padding', '0px 16px');
});

test('the desktop conversation is a side panel with its own padding', async ({ page }) => {
  desktopOnly();
  await assistantMonday(page);
  await stubTurns(page, { held: { question: 'workplaceId' } });
  await sendRequest(page, 'Marcar Pedro Martins quinta às 15h');

  const panel = conversation(page);
  await expect(panel).toHaveCSS('padding', '20px 24px 24px');
  await expect(panel).toHaveCSS('row-gap', '18px');
  await expect(panel).toHaveCSS('outline-style', 'none');
  expect((await panel.boundingBox())?.width).toBe(440);
});
