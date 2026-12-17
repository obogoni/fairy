import { monday, open } from '../e2e/agenda-support.js';
import { expect, test } from '../e2e/support.js';
import { ariaTree } from './aria.js';

// Hoje as approved: Ana ended, Carlos under way, Juliana next, Marcos and Beatriz later, on the
// Monday of the captures at 10:20 in São Paulo. Fake data only (D4).
test('Hoje', async ({ page }) => {
  await monday(page);
  await open(page);

  await expect(page).toHaveScreenshot('hoje.png');
  expect(ariaTree(await page.locator('body').ariaSnapshot())).toMatchSnapshot('hoje.aria.yml');
});
