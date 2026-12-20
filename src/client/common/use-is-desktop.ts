import { useSyncExternalStore } from 'react';

/**
 * The desktop layout's media query, built from `--breakpoint-md` in Siso's theme (siso.css), the
 * one place the width is written (AD-062). Read when the hook reads, never when this module loads:
 * under `pnpm dev` the stylesheet arrives after the modules that import this one. Without the
 * variable, a stylesheet that failed to load, there is no query and the page takes the phone
 * layout rather than fail.
 */
export function desktopQuery(): string | null {
  const width = getComputedStyle(document.documentElement).getPropertyValue('--breakpoint-md');
  return width.trim() === '' ? null : `(min-width: ${width.trim()})`;
}

/** Whether the window is at the desktop's width now. */
export function isDesktopNow(): boolean {
  const query = desktopQuery();
  return query !== null && window.matchMedia(query).matches;
}

export function useIsDesktop(): boolean {
  return useSyncExternalStore((onChange) => {
    const query = desktopQuery();
    if (query === null) {
      return () => undefined;
    }
    const media = window.matchMedia(query);
    media.addEventListener('change', onChange);
    return () => {
      media.removeEventListener('change', onChange);
    };
  }, isDesktopNow);
}
