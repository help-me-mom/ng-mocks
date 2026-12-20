import * as angularCore from '@angular/core';

import { protectEffectDependency } from './func.is-never-mock-provider';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import withDeclarationInjector, { getPendingFactories } from './ng-mocks-runtime-inject-declaration';

export type FormEffect = { run(): void } | { invoke(): void } | { hooks: unknown[] };
type Assign<T> = (result: T, effect: FormEffect) => void;
type Location = Parameters<typeof getPendingFactories>;
const core: Record<string, unknown> = { ...angularCore };

interface RenderManager {
  handler?: {
    callbacks?: Set<FormEffect>;
    buckets?: Record<string, Set<FormEffect>>;
    deferredCallbacks: Set<FormEffect>;
  };
  impl?: {
    sequences: Set<FormEffect>;
    deferredRegistrations: Set<FormEffect>;
  };
}

interface ScheduledEffect {
  run(): void;
  hasRun?: boolean;
  watcher?: Record<symbol, { hasRun: boolean }>;
}

interface EffectScheduler {
  queues: Map<unknown, Set<ScheduledEffect>>;
}

// An environment injector registers effects and render callbacks outside the view.
// Registrations made during rendering can wait in a separate queue.
const getCallbacks = (manager: RenderManager, effects?: Set<FormEffect>) => {
  const callbacks = new Set<FormEffect>(effects);
  const add = (entries: Set<FormEffect>) => {
    for (const entry of entries) {
      callbacks.add(entry);
    }
  };
  const { handler } = manager;
  /* istanbul ignore if: Angular 16 and 17 compatibility suites */
  if (handler) {
    if (handler.callbacks) {
      add(handler.callbacks);
    }
    if (handler.buckets) {
      for (const phase of Object.keys(handler.buckets)) {
        add(handler.buckets[phase]);
      }
    }
    add(handler.deferredCallbacks);
  }
  if (manager.impl) {
    add(manager.impl.sequences);
    add(manager.impl.deferredRegistrations);
  }
  return callbacks;
};

// The view injector reaches the application scheduler even in an empty outlet.
const getManagers = (view: Record<number, unknown>) => {
  const injector = view[9] as angularCore.Injector;
  const manager = core.ɵAfterRenderManager || /* istanbul ignore next: Angular 17 */ core.ɵAfterRenderEventManager;
  return {
    render: injector.get(manager as angularCore.Type<RenderManager>),
    effects: injector.get(core.ɵEffectScheduler as angularCore.Type<EffectScheduler>),
  };
};

// A model write can schedule another observer that has already run.
const hasRun = (effect: ScheduledEffect) => {
  // Angular 17 does not export the watch node's symbol.
  /* istanbul ignore if: Angular 17 and 18 keep the flag on the watch node */
  if (effect.watcher) {
    for (const key of Object.getOwnPropertySymbols(effect.watcher)) {
      if (effect.watcher[key].hasRun) {
        return true;
      }
    }
  }
  return effect.hasRun;
};

const getScheduled = ({ render, effects }: ReturnType<typeof getManagers>, local?: Set<FormEffect>) => {
  const callbacks = getCallbacks(render, local);
  for (const queue of effects.queues.values()) {
    for (const effect of queue) {
      /* istanbul ignore else: Angular 17 to 19 remove effects from the queue after each run */
      if (!hasRun(effect)) {
        callbacks.add(effect);
      }
    }
  }
  return callbacks;
};

// A new view defers the first scheduling request. Observe that request separately
// because the effect is not yet in the queue when the constructor returns.
/* istanbul ignore next: Angular 17 and 18 compatibility suites */
const observeScheduled = <T>(location: Location, create: () => T, dependency: unknown, assign: Assign<T>) => {
  const managers = getManagers(location[0]);
  const before = getScheduled(managers);
  const pending = new Set<FormEffect>();
  let register = (effect: FormEffect): void => {
    pending.add(effect);
  };
  const owner: T = withDeclarationInjector(
    create,
    (token, get, fallback) => {
      const scheduler = get();
      // An empty outlet injector returns Angular's sentinel. Keep the parent lookup intact.
      if (scheduler === fallback || token !== dependency) {
        return scheduler;
      }
      return {
        scheduleEffect: (effect: FormEffect) => {
          register(effect);
          scheduler.scheduleEffect(effect);
        },
      };
    },
    location,
  );
  for (const callback of getScheduled(managers)) {
    if (!before.has(callback)) {
      pending.add(callback);
    }
  }
  register = effect => assign(owner, effect);
  for (const effect of pending) {
    register(effect);
  }
  return owner;
};

const getEffectReader = (view: Record<number, unknown>) => {
  const { effectManager, afterRenderEventManager } = view[10] as {
    effectManager?: { all: Set<FormEffect> };
    afterRenderEventManager?: RenderManager;
  };
  // Angular 16 keeps its watches on the view environment's effect manager.
  /* istanbul ignore if: Angular 16 compatibility suite */
  if (effectManager) {
    return () => getCallbacks(afterRenderEventManager ?? {}, effectManager.all);
  }
  const managers = getManagers(view);
  return () => {
    const effects = view[23]; // EFFECTS
    const sequences = view[25] as FormEffect[] | null; // AFTER_RENDER_SEQUENCES_TO_ADD
    if (
      !(effects instanceof Set) &&
      !sequences?.length &&
      !managers.render.impl &&
      managers.effects.queues.size === 0
    ) {
      return undefined;
    }
    const entries = getScheduled(managers, effects instanceof Set ? effects : undefined);
    for (const sequence of sequences ?? []) {
      entries.add(sequence);
    }
    return entries;
  };
};

export const observeEffects = <T>(location: Location, create: () => T, assign: Assign<T>) => {
  const dependency = protectEffectDependency();
  /* istanbul ignore if: Angular versions without effects */
  if (!dependency) {
    return create();
  }
  /* istanbul ignore if: Angular 17 and 18 compatibility suites */
  if (isNgInjectionToken(dependency)) {
    return observeScheduled(location, create, dependency, assign);
  }
  const getEffects = getEffectReader(location[0]);
  const before = getEffects();
  const owner = create();
  for (const effect of getEffects() ?? []) {
    if (!before?.has(effect)) {
      assign(owner, effect);
    }
  }
  return owner;
};
