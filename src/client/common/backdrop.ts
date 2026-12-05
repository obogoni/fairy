import { useLayoutEffect } from 'react';
import { useOutletContext } from 'react-router';

/** What a layout that draws something behind a form offers it: whether the form is on screen. */
export type ShowBackdrop = (shown: boolean) => void;

/**
 * Says to the layout around the form that the form is on screen, so the page behind is drawn
 * only then: while the form loads or fails, its own screen shows alone and in view.
 */
export function useShowBackdrop(): void {
  const show = useOutletContext<ShowBackdrop | undefined>();
  useLayoutEffect(() => {
    show?.(true);
    return () => {
      show?.(false);
    };
  }, [show]);
}
