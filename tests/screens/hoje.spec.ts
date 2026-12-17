import { monday, open } from '../e2e/agenda-support.js';
import { test } from '../e2e/support.js';
import { shoot } from './shoot.js';

// Hoje as approved: Ana ended, Carlos under way, Juliana next, Marcos and Beatriz later, on the
// Monday of the captures at 10:20 in São Paulo. Fake data only (D4).
test('Hoje', async ({ page }) => {
  await monday(page);
  await open(page);

  await shoot(page, 'hoje');
});
