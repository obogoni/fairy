import { afterEach, describe, expect, it, vi } from 'vitest';
import { desktopQuery, isDesktopNow } from './use-is-desktop.js';

// The phone/desktop split is read from Siso's theme, and a page without it takes the phone layout
// (preflight plan, criteria 12 and 14, AD-062).

/** A page whose root holds `--breakpoint-md: <breakpoint>`, at `width` px wide. */
function page(breakpoint: string, width: number) {
  const matchMedia = vi.fn((query: string) => {
    const min = /^\(min-width: (\d+)px\)$/.exec(query)?.[1];
    return { matches: min !== undefined && width >= Number(min) };
  });
  vi.stubGlobal('document', { documentElement: {} });
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: (name: string) => (name === '--breakpoint-md' ? breakpoint : ''),
  }));
  vi.stubGlobal('window', { matchMedia });
  return matchMedia;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the desktop query', () => {
  it("is built from the theme's --breakpoint-md", () => {
    page(' 768px', 1440);
    expect(desktopQuery()).toBe('(min-width: 768px)');
  });

  it('follows the theme when it changes', () => {
    page('900px', 1440);
    expect(desktopQuery()).toBe('(min-width: 900px)');
  });

  it('is none when the theme is missing', () => {
    page('', 1440);
    expect(desktopQuery()).toBeNull();
  });
});

describe('whether the window is at the desktop width', () => {
  it.each([
    [767, false],
    [768, true],
    [1440, true],
  ])('at %i px: %s', (width, desktop) => {
    page('768px', width);
    expect(isDesktopNow()).toBe(desktop);
  });

  it('is the phone layout, without asking the window, when the theme is missing', () => {
    const matchMedia = page('', 1440);
    expect(isDesktopNow()).toBe(false);
    expect(matchMedia).not.toHaveBeenCalled();
  });
});
