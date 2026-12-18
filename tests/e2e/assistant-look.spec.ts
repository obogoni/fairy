import { open } from './agenda-support.js';
import { assistantMonday, bar, requestBox } from './assistant-support.js';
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
