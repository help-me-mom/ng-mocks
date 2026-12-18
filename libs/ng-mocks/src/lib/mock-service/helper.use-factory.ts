import { FactoryProvider, Injector } from '@angular/core';

import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { beforeDeclarationOverrides } from '../common/ng-mocks-injected-declarations';
import { getDefaultMocks } from '../common/ng-mocks-universe';
import { applyPartialMock } from '../mock-helper/mock-helper.stub';
import mockInstanceApply from '../mock-instance/mock-instance-apply';

import { MockService } from './mock-service';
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

    const override = callback(instance, injector);
    if (token) {
      instance = override;
    } else if (override) {
      instance = applyPartialMock(instance, override);
    }
  }

  return instance;
};

export default <D, I>(
  provide: D,
  init?: () => I,
  overrides?: (instance: I, injector: Injector, def: D) => I | Partial<I>,
): FactoryProvider => ({
  deps: [Injector],
  provide,
  useFactory: (injector?: Injector) => {
    // The target may be declared after MockProvider creates the recipe.
    const def = funcExtractForwardRef(provide);
    const instance = init ? init() : MockService(def);

    const callbacks = getDefaultMocks(def);
    const customizations = mockInstanceApply(def);
    const finish = beforeDeclarationOverrides(def, instance);
    if (overrides) {
      callbacks.push(overrides);
    }
    callbacks.push(...customizations);

    const result = applyCallback(def, instance, callbacks, injector, overrides);
    if (result === instance) {
      finish?.();
    }
    // Token callbacks and precise replacements can discard the original mock.
    getSpyCache()?.track(result, injector);
    return result;
  },
});
