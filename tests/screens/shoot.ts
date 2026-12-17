import type { Page } from '@playwright/test';
import { expect } from '../e2e/support.js';
import { ariaTree } from './aria.js';

/** The screen as it is now: its picture and its masked aria snapshot, under `name` (ADR 0024). */
export async function shoot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(`${name}.png`);
  expect(ariaTree(await page.locator('body').ariaSnapshot())).toMatchSnapshot(`${name}.aria.yml`);
}
