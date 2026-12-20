import { FactoryProvider, forwardRef, Injector } from '@angular/core';
import * as angularCore from '@angular/core';

import funcExtractForwardRef, { isForwardReference, providerReferences } from '../common/func.extract-forward-ref';
import { getElementDefinition } from '../common/func.get-view-engine-provider';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { forwardedFactories } from '../common/func.resolve-provider';
import { beforeDeclarationOverrides } from '../common/ng-mocks-injected-declarations';
import { registering, StaticRecords } from '../common/ng-mocks-module-providers';
import { observeSpyInjector } from '../common/ng-mocks-test-bed-injection';
import { getDefaultMocks } from '../common/ng-mocks-universe';
import { applyPartialMock } from '../mock-helper/mock-helper.stub';
import mockInstanceApply, { memberOverrides } from '../mock-instance/mock-instance-apply';

import { createProviderService } from './mock-service';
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

interface FactoryInjector extends Injector {
  _lView?: { 1: object };
  _records?: StaticRecords;
}

const registeredKey = (injector: FactoryInjector, keys: WeakMap<object, unknown>, factory: object) => {
  // View Engine's StaticInjector stores the original factory with its resolved token.
  /* istanbul ignore if: View Engine compatibility suites */
  if (injector._records) {
    const records = injector._records;
    for (const [token, record] of records) {
      if (record?.fn === factory) {
        return token;
      }
      // For multi providers the aggregate comes first. Each dependency
      // points to the original recipe that Angular uses as its private key.
      if (record && 'token' in record) {
        for (const dep of record.deps) {
          if (records.get(dep.token)?.fn === factory) {
            return token;
          }
        }
      }
    }
  }
  return keys.get(injector._lView?.[1] ?? injector);
};

export default <D, I>(
  provide: D,
  init?: (injector?: Injector) => I,
  overrides?: (instance: I, injector: Injector, def: D) => I | Partial<I>,
): FactoryProvider => {
  const resolve = (target: unknown) => (injector?: Injector) => {
    // The target may be declared after MockProvider creates the recipe.
    const def = funcExtractForwardRef(target);
    const instance = init ? init(injector) : createProviderService(def);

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
  if (isForwardReference(provide)) {
    // Let Angular select the key at registration. Creating the mock later must
    // not evaluate the original reference again or copy a shared multi provider.
    let selected: unknown = provide;
    const keys = new WeakMap<object, unknown>();
    const token = forwardRef(() => {
      selected = funcExtractForwardRef(provide);
      // Dynamic components can register a recipe outside TestBed's compiler.
      /* istanbul ignore next: View Engine has no current view accessor */
      const view = !registering.injector && angularCore.ɵɵgetCurrentView?.();
      const owner = Array.isArray(view) ? view[1] : registering.injector;
      if (owner) {
        keys.set(owner, selected);
      }
      return selected;
    });
    providerReferences.set(token, provide);
    const useFactory = (injector?: Injector) =>
      resolve((injector && registeredKey(injector, keys, useFactory)) ?? selected)(injector);
    forwardedFactories.set(useFactory, { token, resolve });
    return { deps: [Injector], provide: token, useFactory };
  }
  return { deps: [Injector], provide, useFactory: resolve(provide) };
};
