import { useSyncExternalStore } from 'react';

/** The desktop layout starts here; the stylesheets use the same width. */
const DESKTOP_QUERY = '(min-width: 768px)';

export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(DESKTOP_QUERY);
      media.addEventListener('change', onChange);
      return () => {
        media.removeEventListener('change', onChange);
      };
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );
}
