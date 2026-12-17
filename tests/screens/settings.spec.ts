import type { Page } from '@playwright/test';
import { monday } from '../e2e/agenda-support.js';
import { expect, seed, test } from '../e2e/support.js';
import { shoot } from './shoot.js';

// Ajustes and Arquivar (agenda-screens 18, 19). Names are invented (D4).

async function ajustes(page: Page): Promise<void> {
  await page.goto('/ajustes');
  await expect(page.getByRole('heading', { name: 'Locais' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Arquivar Odonto Centro' })).toBeVisible();
}

test('Ajustes', async ({ page }) => {
  await monday(page);
  await ajustes(page);

  await shoot(page, 'ajustes');
});

test('Arquivar', async ({ page }) => {
  const { who } = await monday(page);
  // The server counts what is ahead of its own clock, not the page's: these stay ahead.
  for (const localDate of ['2099-03-02', '2099-03-03', '2099-03-04']) {
    await seed(page, who, {
      patientName: 'Paulo Mendes',
      localDate,
      localStart: '09:00',
      workplace: 1,
    });
  }
  await ajustes(page);
  await page.getByRole('button', { name: 'Arquivar Odonto Centro' }).click();
  await expect(page.getByText('Há 3 consultas futuras nesse local.')).toBeVisible();

  await shoot(page, 'arquivar');
});
