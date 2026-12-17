import { getGlobalState } from '../common/ng-mocks-universe';

import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { copyStub } from './helper.mock';

// An emitter can be an explicit replacement for another output on the same mock.
const generatedBindings = getGlobalState('mock:bindings', () => new WeakMap<object, Map<string | symbol, unknown>>());

export const rememberBinding = (instance: object, key: string, value: unknown): void => {
  const bindings = generatedBindings.get(instance) || new Map();
  bindings.set(key, value);
  generatedBindings.set(instance, bindings);
};

const shouldSkipKey = (key: string | symbol): boolean => {
  if (typeof key === 'symbol') {
    return false;
  }

  return key.startsWith('__') || key.startsWith('ngMocksRender_');
};

export default (seed: any, target: any): void => {
  if (!seed || !target || seed === target) {
    return;
  }

  // Copy configurable own descriptors so spies, getters, and ad-hoc stubs keep their identity when
  // Angular later creates a different local declaration instance.
  for (const key of [...Object.getOwnPropertyNames(seed), ...Object.getOwnPropertySymbols(seed)]) {
    if (shouldSkipKey(key)) {
      continue;
    }

    const descriptor = helperExtractPropertyDescriptor(seed, key);
    if (
      !descriptor ||
      descriptor.configurable === false ||
      (descriptor.value && generatedBindings.get(seed)?.get(key) === descriptor.value)
    ) {
      continue;
    }

    copyStub(seed, target, key, descriptor, true);
  }
};
