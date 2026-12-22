import * as angularCore from '@angular/core';

import coreDefineProperty from './core.define-property';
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
    register(sequence: FormEffect): void;
    sequences: Set<FormEffect>;
    deferredRegistrations: Set<FormEffect>;
  };
}

interface ScheduledEffect {
  run(): void;
  zone?: unknown;
  hasRun?: boolean;
  watcher?: Record<symbol, { hasRun: boolean }>;
}

interface EffectScheduler {
  add?(effect: ScheduledEffect): void;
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

// Follow new registrations in populated queues. A view can share its
// effects and render callbacks across many sibling controls.
const observeRegistrations = <T, K extends string, E extends FormEffect>(
  manager: Partial<Record<K, (entry: E) => unknown>>,
  key: K,
  create: () => T,
  assign: Assign<T>,
  pending: (entry: E) => boolean,
) => {
  const descriptor = Object.getOwnPropertyDescriptor(manager, key);
  const register = manager[key]!;
  const added: E[] = [];
  coreDefineProperty(manager, key, (entry: E) => {
    const result = register.call(manager, entry);
    added.push(entry);
    return result;
  });
  let owner: T;
  try {
    owner = create();
  } finally {
    // A nested factory can return to an outer registration observer.
    if (descriptor) {
      Object.defineProperty(manager, key, descriptor);
    } else {
      delete manager[key];
    }
  }
  for (const entry of added) {
    // A callback can be cancelled during setup or still belong to the view.
    if (pending(entry)) {
      assign(owner, entry);
    }
  }
  return owner;
};

const getPendingRender = (view: Record<number, unknown>, impl: RenderManager['impl']) => {
  const sequences = view[25] as FormEffect[] | null; // AFTER_RENDER_SEQUENCES_TO_ADD
  const start = sequences?.length ?? 0;
  if (!impl || !(impl.sequences.size > 0 || impl.deferredRegistrations.size > 0 || start)) {
    return undefined;
  }
  const last = sequences?.[start - 1];
  let added: Set<FormEffect> | undefined;
  return {
    manager: impl,
    has: (sequence: FormEffect) => {
      if (impl.sequences.has(sequence) || impl.deferredRegistrations.has(sequence)) {
        return true;
      }
      // Angular appends local callbacks. Cancellation or a flush can remove
      // the previous tail. Only check callbacks registered during this setup.
      const current = (view[25] as FormEffect[] | null) ?? [];
      added ??= new Set(current.slice(current[start - 1] === last ? start : 0));
      return added.has(sequence);
    },
  };
};

const getEffectReader = (view: Record<number, unknown>) => {
  const { effectManager, afterRenderEventManager } = view[10] as {
    effectManager?: { all: Set<FormEffect> };
    afterRenderEventManager?: RenderManager;
  };
  // Angular 16 keeps its watches on the view environment's effect manager.
  /* istanbul ignore if: Angular 16 compatibility suite */
  if (effectManager) {
    return {
      read: () => getCallbacks(afterRenderEventManager ?? {}, effectManager.all),
      pending: undefined,
      root: undefined,
      local: undefined,
    };
  }
  const managers = getManagers(view);
  // Schedulers with add retain clean effects. Rescheduling an existing effect
  // calls schedule instead and must not transfer its listener to the accessor.
  const root = managers.effects.queues.size > 0 && managers.effects.add ? managers.effects : undefined;
  const local: Set<FormEffect> | undefined = view[23] instanceof Set ? view[23] : undefined; // EFFECTS
  const pending = getPendingRender(view, managers.render.impl);
  if (pending) {
    // The registration observer handles these callbacks separately.
    managers.render = {};
  }
  const read = () => {
    // The first registration can create a queue during setup.
    const effects = local ? undefined : view[23];
    const sequences = pending ? undefined : (view[25] as FormEffect[] | null);
    if (
      !(effects instanceof Set) &&
      !sequences?.length &&
      !managers.render.impl &&
      (root || managers.effects.queues.size === 0)
    ) {
      return undefined;
    }
    const created = effects instanceof Set ? effects : undefined;
    const entries = root ? getCallbacks(managers.render, created) : getScheduled(managers, created);
    for (const sequence of sequences ?? []) {
      entries.add(sequence);
    }
    return entries;
  };
  return { read, pending, root, local };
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
  const { read, pending, root, local } = getEffectReader(location[0]);
  const before = read();
  const setup = local ? () => observeRegistrations(local, 'add', create, assign, effect => local.has(effect)) : create;
  const run = pending ? () => observeRegistrations(pending.manager, 'register', setup, assign, pending.has) : setup;
  const owner = root
    ? observeRegistrations(
        root,
        'add',
        run,
        assign,
        effect => !hasRun(effect) && !!root.queues.get(effect.zone)?.has(effect),
      )
    : run();
  for (const effect of read() ?? []) {
    if (!before?.has(effect)) {
      assign(owner, effect);
    }
  }
  return owner;
};
