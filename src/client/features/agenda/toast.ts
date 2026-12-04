import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';
import type { Appointment } from '../../../shared/appointment.js';

/**
 * "Consulta de … cancelada." (captures 15 and 33): shown on the screen the cancel landed on, for 10
 * seconds or until another screen opens, whichever comes first. It lives in memory only.
 */
export interface CancelledToast {
  appointment: Appointment;
  /** The path and query it is shown on. */
  path: string;
}

export const TOAST_MS = 10_000;

let current: CancelledToast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function showCancelled(appointment: Appointment, path: string): void {
  clearTimeout(timer);
  current = { appointment, path };
  timer = setTimeout(dropToast, TOAST_MS);
  emit();
}

/** Once "Desfazer" is used, the message waits for its answer instead of its 10 seconds. */
export function holdToast(): void {
  clearTimeout(timer);
}

export function dropToast(): void {
  clearTimeout(timer);
  if (current !== null) {
    current = null;
    emit();
  }
}

export function useToast(): CancelledToast | null {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    () => current,
  );
}

/** Opening another screen takes the message away; mounted once, above every signed-in screen. */
export function useDropToastOnLeave(): void {
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;
  useEffect(() => {
    if (current !== null && current.path !== here) {
      dropToast();
    }
  }, [here]);
}
