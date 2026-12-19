import { FactoryProvider, Injector } from '@angular/core';

import funcExtractForwardRef, { isForwardReference } from '../common/func.extract-forward-ref';
import { getElementDefinition } from '../common/func.get-view-engine-provider';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { forwardedFactories } from '../common/func.resolve-provider';
import { beforeDeclarationOverrides } from '../common/ng-mocks-injected-declarations';
import { observeSpyInjector } from '../common/ng-mocks-test-bed-injection';
import { getDefaultMocks } from '../common/ng-mocks-universe';
import { applyPartialMock } from '../mock-helper/mock-helper.stub';
import mockInstanceApply, { memberOverrides } from '../mock-instance/mock-instance-apply';

import { createMockService } from './mock-service';
import { getSpyCache } from './spy-cache';

const applyCallback = (def: any, inst: any, callbacks: any[], injector?: Injector, overrides?: any) => {
  let instance: any = inst;
  const token = isStringOrInjectionToken(def);

  for (const callback of callbacks) {
    if (callback === overrides) {
      instance = callback(instance, injector, def);
      // An explicit undefined class has no instance for MockInstance to customize.
      if (instance === undefined && !token) {
        return undefined;
      }

      continue;
    }

    // A user callback can wrap an existing spy, even with default or rest arguments.
    if (!memberOverrides.has(callback)) {
      getSpyCache()?.track(instance, injector);
    }
    const override = callback(instance, injector);
    if (token) {
      instance = override;
    } else if (override) {
      instance = applyPartialMock(instance, override);
    }
  }

  return instance;
};

// A callback can replace or discard its own spies. Track only the final
// result. A nested injector request creates an independently cached service.
const customize = (factory: () => unknown, injector: Injector) => {
  const spies = getSpyCache();
  // Node factories also access the module injector directly.
  if (!spies || '_tNode' in injector || getElementDefinition(injector)) {
    return factory();
  }
  const previous = spies.customizing;
  observeSpyInjector(injector, spies);
  spies.customizing = new Map();
  try {
    return factory();
  } finally {
    spies.customizing = previous;
  }
};

export default <D, I>(
  provide: D,
  init?: () => I,
  overrides?: (instance: I, injector: Injector, def: D) => I | Partial<I>,
): FactoryProvider => {
  const resolve = (target: unknown) => (injector?: Injector) => {
    // The target may be declared after MockProvider creates the recipe.
    const def = funcExtractForwardRef(target);
    const instance = init ? init() : createMockService(def);

    const callbacks = getDefaultMocks(def);
    const customizations = mockInstanceApply(def);
    const finish = beforeDeclarationOverrides(def, instance);
    if (overrides) {
      callbacks.push(overrides);
    }
    callbacks.push(...customizations);

    const apply = () => {
      const result = applyCallback(def, instance, callbacks, injector, overrides);
      if (result === instance) {
        finish?.();
      }
      getSpyCache()?.track(result, injector);
      return result;
    };
    return callbacks.length > 0 && injector ? customize(apply, injector) : apply();
  };
  const useFactory = resolve(provide);
  if (isForwardReference(provide)) {
    forwardedFactories.set(useFactory, { token: provide, resolve });
  }
  return { deps: [Injector], provide, useFactory };
};
