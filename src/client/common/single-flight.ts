import { useState } from 'react';

/** Runs one job at a time: a job started while another runs does nothing. */
export function singleFlight(): (job: () => Promise<unknown>) => Promise<void> {
  let running = false;
  return async (job) => {
    if (running) {
      return;
    }
    running = true;
    try {
      await job();
    } catch {
      // The job reports its own failure; the guard only lets the next one run.
    } finally {
      running = false;
    }
  };
}

/** A double tap reaches the handler twice before the disabled state renders: one send per tap. */
export function useSingleFlight(): (job: () => Promise<unknown>) => Promise<void> {
  const [once] = useState(singleFlight);
  return once;
}
