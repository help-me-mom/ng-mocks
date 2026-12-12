import { FactoryProvider, Injector } from '@angular/core';

import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { isNgInjectionToken } from '../common/func.is-ng-injection-token';
import ngMocksUniverse from '../common/ng-mocks-universe';
import mockHelperStub from '../mock-helper/mock-helper.stub';
import mockInstanceApply from '../mock-instance/mock-instance-apply';

import { MockService } from './mock-service';

const applyCallbackToken = (def: any): boolean => isNgInjectionToken(def) || typeof def === 'string';

const applyCallback = (def: any, inst: any, callbacks: any[], injector?: Injector, overrides?: any) => {
  let instance: any = inst;
  const token = applyCallbackToken(def);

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
      instance = mockHelperStub(instance, override);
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

    const configGlobal: Set<any> | undefined = ngMocksUniverse.getOverrides().get(def);
    const callbacks = configGlobal ? [...configGlobal] : [];
    if (overrides) {
      callbacks.push(overrides);
    }
    callbacks.push(...mockInstanceApply(def));

    return applyCallback(def, instance, callbacks, injector, overrides);
  },
});
