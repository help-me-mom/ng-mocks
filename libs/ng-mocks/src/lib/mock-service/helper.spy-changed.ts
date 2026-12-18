import coreDefineProperty from '../common/core.define-property';
import { isReference } from '../common/core.helpers';
import { getGlobalState } from '../common/ng-mocks-universe';

import { isStub } from './helper.mock';

// Queued returns and argument-specific strategies can change without a new
// default implementation. Observe configuration without calling the spy.
type UseOriginal = (nativeMatch: boolean) => boolean;
interface Plan {
  revision: number;
  customFactory?: boolean;
  matches?: Set<Plan>;
  strategies?: Set<object>;
  selections?: Map<object, { key: string; args: unknown[] }>;
}
const plans = getGlobalState('mock:plans', () => new WeakMap<object, Plan>());
export const customSpyFactories = getGlobalState('mock:customSpyFactories', () => new WeakSet<object>());

const observePlan = (spy: object, methods: string[]): Plan => {
  const previous = plans.get(spy);
  if (previous) {
    return previous;
  }
  const plan: Plan = { revision: 0 };
  for (const key of methods) {
    const descriptor = Object.getOwnPropertyDescriptor(spy, key);
    if (!descriptor?.writable || typeof descriptor.value !== 'function') {
      continue;
    }
    const configure = descriptor.value;
    Object.defineProperty(spy, key, {
      value(this: unknown, ...args: unknown[]) {
        const revision = plan.revision;
        plan.revision += 1;
        const result = configure.apply(this, args);
        // Callers can keep the returned strategy and change it after injection.
        if (key === 'whenCalledWith' && result) {
          // A temporary default only restores its own implementation.
          (plan.matches ??= new Set()).add(observePlan(result, methods));
          (plan.selections ??= new Map()).set(result, { key, args });
        } else if (key === 'withArgs') {
          const strategy = result && readField(result, 'and');
          if (strategy && typeof strategy === 'object') {
            // Looking up the same argument strategy is a read. Its plan is
            // compared separately if the caller configures it later.
            const strategies = (plan.strategies ??= new Set());
            if (strategies.has(strategy)) {
              plan.revision = revision;
            } else {
              strategies.add(strategy);
              (plan.selections ??= new Map()).set(result, { key, args });
            }
          }
        } else if (key === 'mockReset') {
          plan.matches = undefined;
          plan.selections = undefined;
        }
        if (key !== 'withImplementation') {
          return result;
        }
        // Jest and Vitest restore the previous plan when the callback completes.
        const restore = (value: unknown) => {
          plan.revision = revision;
          return value;
        };
        return typeof result?.then === 'function' ? result.then(restore) : restore(result);
      },
    });
  }
  plans.set(spy, plan);
  return plan;
};

const readField = (target: object, key: string): unknown => Object.getOwnPropertyDescriptor(target, key)?.value;

// Keep the factory's own methods local. A later assignment can instead be
// an implementation supplied by the test.
const factoryMethods = getGlobalState('mock:factoryMethods', () => new WeakMap<object, Map<string, unknown>>());
export const rememberSpyMethods = (spy: object) => {
  const methods = new Map<string, unknown>();
  for (const key of Object.keys(spy)) {
    const value = readField(spy, key);
    if (typeof value === 'function') {
      methods.set(key, value);
    }
  }
  factoryMethods.set(spy, methods);
};

// A queued or argument-specific implementation still uses the provider default
// on other calls. Do not copy the provider's call history or consume its queue.
const snapshotImplementation = (source: object, owner = source) => {
  // A native spy may already have private argument matches. After adding local
  // matches, delegate unmatched calls to the owner of the original strategies.
  const native =
    typeof source === 'function' &&
    (plans.get(source)?.customFactory || !readField(source, '__ngMocks')) &&
    ('withArgs' in source || 'whenCalledWith' in source);
  const localDefault = (target: object, current: unknown, useOriginal?: UseOriginal) => {
    if (typeof owner !== 'function' || !(native || useOriginal)) {
      return current;
    }
    return function (this: unknown, ...args: unknown[]) {
      const match = native && !!plans.get(target)?.selections;
      if (useOriginal ? useOriginal(match) : match) {
        try {
          return owner.apply(this, args);
        } finally {
          // A call consumes the queued implementation exposed by Vitest even when it throws.
          if (typeof implementation === 'function') {
            current = implementation.call(source);
          }
        }
      }
      return typeof current === 'function' ? current.apply(this, args) : undefined;
    };
  };
  const implementation = readField(source, 'getMockImplementation');
  if (readField(source, '_isMockFunction') === true && typeof implementation === 'function') {
    const current = implementation.call(source);
    const readName = readField(source, 'getMockName');
    const name = typeof readName === 'function' ? readName.call(source) : undefined;
    return (target: object, useOriginal?: UseOriginal) => {
      // A custom factory can queue a return on every new copy. Only the provider owns that queue.
      const reset = readField(target, 'mockReset');
      if (typeof reset === 'function') {
        reset.call(target);
      }
      const rename = readField(target, 'mockName');
      if (typeof name === 'string' && typeof rename === 'function') {
        rename.call(target, name);
      }
      const configure = readField(target, 'mockImplementation');
      const fallback = localDefault(target, current, useOriginal);
      if (fallback && typeof configure === 'function') {
        configure.call(target, fallback);
      }
    };
  }
  const strategy = readField(source, 'and');
  if (strategy && typeof strategy === 'object') {
    const plan = readField(strategy, 'plan');
    if (typeof plan === 'function') {
      const identity = readField(strategy, 'identity');
      const originalFn = readField(strategy, 'originalFn');
      const unconfigured = !native && plan === readField(strategy, '_defaultPlan');
      return (target: object, useOriginal?: UseOriginal) => {
        const local = readField(target, 'and');
        if (!local || typeof local !== 'object') {
          return;
        }
        if (typeof identity === 'string') {
          setSetting(local, 'identity', identity, false);
        }
        if (!unconfigured || useOriginal) {
          const value = localDefault(target, plan, useOriginal);
          Object.defineProperty(local, 'plan', { value });
          // Jasmine's callThrough selects the original function on this strategy.
          Object.defineProperty(local, 'originalFn', { value: originalFn });
          // Jasmine compares the two functions to reject unmatched arguments.
          if (unconfigured) {
            Object.defineProperty(local, '_defaultPlan', { value });
          }
        }
      };
    }
  }
  // Custom factories can close over their own settings object. Keep that
  // object local and transfer writable settings without invoking getters.
  const settings = captureSettings(source);
  return (target: object) => {
    for (const [key, value] of settings.get(source)!) {
      const current = readField(target, key);
      if (value && typeof value === 'object' && current && typeof current === 'object') {
        for (const [name, setting] of settings.get(value)!) {
          setSetting(current, name, setting, true);
        }
      } else {
        const methods = factoryMethods.get(source);
        setSetting(target, key, value, !!methods && methods.get(key) !== value);
      }
    }
  };
};

const setSetting = (target: object, key: string, value: unknown, custom: boolean) => {
  if (isReference(value) && (!custom || typeof value !== 'function')) {
    return;
  }
  if (Object.getOwnPropertyDescriptor(target, key)?.writable) {
    Object.defineProperty(target, key, { value });
  } else if (custom && !(key in target) && Object.isExtensible(target)) {
    // A custom factory can leave an optional setting absent until the first assignment.
    coreDefineProperty(target, key, value, true);
  }
};

// Keep matches that were configured through the public stub before injection.
export const snapshotSpyDefault = (source: object) => {
  const fallback = snapshotImplementation(source);
  const matches: Array<{ key: string; args: unknown[]; apply: typeof fallback }> = [];
  for (const [result, { key, args }] of plans.get(source)?.selections ?? []) {
    matches.push({ key, args, apply: snapshotImplementation(result, source) });
  }
  return matches.length > 0
    ? (target: object, useOriginal?: UseOriginal) => {
        fallback(target, useOriginal);
        for (const { key, args, apply } of matches) {
          const select = readField(target, key);
          if (typeof select === 'function') {
            apply(select.apply(target, args), useOriginal);
          }
        }
      }
    : fallback;
};

// Compare Jasmine's default strategy and custom spy settings without reading user getters.
const captureSettings = (value: object, strategies?: Set<object>) => {
  const state = new Map<object, Map<string, unknown>>();
  const capture = (object: object) => {
    const fields = new Map<string, unknown>();
    for (const key of Object.keys(object)) {
      fields.set(key, readField(object, key));
    }
    state.set(object, fields);
    return fields;
  };
  for (const settings of capture(value).values()) {
    if (settings && typeof settings === 'object') {
      capture(settings);
    }
  }
  for (const strategy of strategies ?? []) {
    capture(strategy);
  }
  return state;
};

const settingsChanged = (value: object, strategies?: Set<object>) => {
  const state = captureSettings(value, strategies);
  return () => {
    for (const [object, fields] of state) {
      if (Object.keys(object).length !== fields.size) {
        return true;
      }
      for (const [key, previous] of fields) {
        if (!Object.is(previous, readField(object, key))) {
          return true;
        }
      }
    }
    return false;
  };
};

const mockMethods = [
  'mockImplementation',
  'mockImplementationOnce',
  'mockReset',
  'whenCalledWith',
  'withImplementation',
];
const jasmineMethods = ['withArgs'];

// A caller can retain a match handle before supplying a spy to MockProvider.
export const observeStubPlan = (value: unknown, factory?: object) => {
  if (isStub(value)) {
    const plan = observePlan(value, readField(value, '_isMockFunction') === true ? mockMethods : jasmineMethods);
    // A user factory can install argument matches before the spy reaches ng-mocks.
    plan.customFactory ||= !!factory && customSpyFactories.has(factory);
  }
};

export const spyChanged = (value: unknown) => {
  if (!isStub(value)) {
    return undefined;
  }
  const mock = readField(value, '_isMockFunction') === true;
  const plan = observePlan(value, mock ? mockMethods : jasmineMethods);
  const revision = plan.revision;
  if (mock) {
    // A frozen spy can change its public implementation without allowing observation of its methods.
    const read = readField(value, 'getMockImplementation');
    if (typeof read === 'function' && !Object.getOwnPropertyDescriptor(value, 'mockImplementation')?.writable) {
      const current = read.call(value);
      return () => read.call(value) !== current;
    }
    // Jest can reset the whole registry without calling mockReset. Its mock
    // accessor exposes replaceable state and its implementation excludes queues.
    // Vitest stores the state as a value and reports the next queued return.
    const persistent =
      typeof read === 'function' && Object.getOwnPropertyDescriptor(value, 'mock')?.set
        ? () => read.call(value)
        : undefined;
    const current = persistent?.();
    // A named Jest spy can lose just a queue. The registry also drops its name.
    const readName = readField(value, 'getMockName');
    const name = typeof readName === 'function' ? () => readName.call(value) : undefined;
    const initialName = name?.();
    const matches = new Map<Plan, number>();
    for (const match of plan.matches ?? []) {
      matches.set(match, match.revision);
    }
    return () => {
      if (name?.() !== initialName || persistent?.() !== current) {
        return true;
      }
      for (const [match, initial] of matches) {
        if (match.revision !== initial) {
          return true;
        }
      }
      // A temporary implementation restores the default, but an existing
      // argument dispatcher retains matches added during the callback.
      return plan.revision !== revision || (!!plan.matches && matches.size > 0 && plan.matches.size !== matches.size);
    };
  }
  const changed = settingsChanged(value, plan.strategies);
  return () => plan.revision !== revision || changed();
};
