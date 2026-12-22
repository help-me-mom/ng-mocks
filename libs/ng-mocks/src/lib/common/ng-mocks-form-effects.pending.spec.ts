import {
  afterNextRender,
  EnvironmentInjector,
  Injector,
  ɵEffectScheduler,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FormEffect, observeEffects } from './ng-mocks-form-effects';

/**
 * An accessor only owns new work that is still scheduled when its
 * factory returns. Listener tests cannot distinguish a cancelled
 * callback from one incorrectly assigned but never executed.
 */
describe('ng-mocks-form-effects:pending work', () => {
  type Location = Parameters<typeof observeEffects>[0];

  it('skips cancelled environment callbacks without a local render queue', () => {
    const injector = TestBed.inject(EnvironmentInjector);
    const location = [
      { 9: injector, 10: {}, 25: null },
      {},
    ] as unknown as Location;
    const calls: string[] = [];
    const assigned: object[] = [];
    afterNextRender(() => calls.push('earlier'), { injector });

    const current = observeEffects(
      location,
      () => {
        const first = afterNextRender(() => calls.push('first'), {
          injector,
        });
        const second = afterNextRender(() => calls.push('second'), {
          injector,
        });
        first.destroy();
        second.destroy();
        return afterNextRender(() => calls.push('current'), {
          injector,
        });
      },
      (_, callback) => assigned.push(callback),
    );

    expect(assigned.length).toBe(1);
    expect(assigned[0] === current).toBe(true);
    TestBed.tick();
    expect(calls).toEqual(['earlier', 'current']);
  });

  it('leaves a pending effect with its original accessor on Angular 19', () => {
    // Angular 19 has no separate add method for new root effects.
    const earlier = { run: () => undefined };
    const current = { run: () => undefined };
    const queue = new Set([earlier]);
    const scheduler = { queues: new Map([[null, queue]]) };
    const injector = Injector.create({
      parent: TestBed.inject(EnvironmentInjector),
      providers: [{ provide: ɵEffectScheduler, useValue: scheduler }],
    });
    const location = [
      { 9: injector, 10: {} },
      {},
    ] as unknown as Location;
    const assigned: FormEffect[] = [];

    observeEffects(
      location,
      () => queue.add(current),
      (_, effect) => assigned.push(effect),
    );

    expect(assigned.length).toBe(1);
    expect(assigned[0]).toBe(current);
    expect(queue.has(earlier)).toBe(true);
  });

  it('skips an effect if its entire zone queue was released during setup', () => {
    const earlier = { zone: {}, run: () => undefined };
    const cancelled = { zone: {}, run: () => undefined };
    const queues = new Map([[earlier.zone, new Set([earlier])]]);
    const scheduler = {
      queues,
      add: (effect: typeof earlier) =>
        queues.set(effect.zone, new Set([effect])),
    };
    const injector = Injector.create({
      parent: TestBed.inject(EnvironmentInjector),
      providers: [{ provide: ɵEffectScheduler, useValue: scheduler }],
    });
    const location = [
      { 9: injector, 10: {} },
      {},
    ] as unknown as Location;
    const assigned: FormEffect[] = [];

    observeEffects(
      location,
      () => {
        scheduler.add(cancelled);
        queues.delete(cancelled.zone);
      },
      (_, effect) => assigned.push(effect),
    );

    expect(assigned).toEqual([]);
    expect(queues.get(earlier.zone)?.has(earlier)).toBe(true);
  });
});
