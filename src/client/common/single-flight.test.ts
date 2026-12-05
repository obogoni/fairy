import { expect, it } from 'vitest';
import { singleFlight } from './single-flight.js';

/** A job that settles when told to. */
function pending() {
  let settle: { resolve: () => void; reject: (error: Error) => void } = {
    resolve: () => undefined,
    reject: () => undefined,
  };
  const promise = new Promise<void>((resolve, reject) => {
    settle = { resolve, reject };
  });
  return { promise, settle };
}

it('singleFlight runs one job at a time and the next after it settles', async () => {
  const once = singleFlight();
  const ran: string[] = [];

  const first = pending();
  const firstRun = once(() => {
    ran.push('first');
    return first.promise;
  });
  await once(() => {
    ran.push('while first runs');
    return Promise.resolve();
  });
  expect(ran).toEqual(['first']);

  first.settle.resolve();
  await firstRun;
  const second = pending();
  const secondRun = once(() => {
    ran.push('second');
    return second.promise;
  });
  second.settle.reject(new Error('refused'));
  await secondRun;

  await once(() => {
    ran.push('after a rejection');
    return Promise.resolve();
  });
  expect(ran).toEqual(['first', 'second', 'after a rejection']);
});
