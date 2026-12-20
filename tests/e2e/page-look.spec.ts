import { monday, open } from './agenda-support.js';
import { expect, phoneOnly, test } from './support.js';

// FRY-87: with Preflight on, Siso's page defaults and its links are set in siso.css's base layer,
// where the screenshots show the result but not the rule behind it.

test("the page keeps Siso's defaults over Preflight (criterion 2)", async ({ page }) => {
  await monday(page);
  await open(page);
  const look = await page.evaluate(() => {
    const html = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    return {
      lineHeight: html.lineHeight,
      font: html.fontFamily,
      colour: html.color,
      background: html.backgroundColor,
      bodyMargin: body.margin,
    };
  });
  expect(look).toEqual({
    lineHeight: 'normal',
    font: 'Nunito, sans-serif',
    colour: 'rgb(42, 30, 92)',
    background: 'rgb(247, 244, 255)',
    bodyMargin: '0px',
  });
});

test('a link is link blue and underlined, and índigo under the pointer (criterion 3)', async ({
  page,
}) => {
  // Hoje's "Cancelados" carries no colour of its own: it is the plain link.
  phoneOnly();
  await monday(page);
  await open(page);
  const link = page.getByRole('link', { name: /^Cancelados/ });
  const style = () =>
    link.evaluate((element) => {
      const computed = getComputedStyle(element);
      return { colour: computed.color, line: computed.textDecorationLine };
    });
  expect(await style()).toEqual({ colour: 'rgb(75, 54, 184)', line: 'underline' });
  await link.hover();
  expect(await style()).toEqual({ colour: 'rgb(42, 30, 92)', line: 'underline' });
});
