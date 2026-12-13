import { Component, Injector, Provider } from '@angular/core';
import * as angularCore from '@angular/core';

import helperMockService from '../mock-service/helper.mock-service';

import coreForm from './core.form';
import { MockControlValueAccessorProxy } from './mock-control-value-accessor-proxy';

const setValueAccessor = (instance: any, ngControl?: any) => {
  if (ngControl && !ngControl.valueAccessor && instance.__ngMocksConfig.setControlValueAccessor) {
    try {
      ngControl.valueAccessor = new MockControlValueAccessorProxy(instance.__ngMocksCtor);
    } catch {
      // nothing to do.
    }
  }
};

const normalizeProxies = (value: any): any[] => (Array.isArray(value) ? value : value ? [value] : []);

// Angular exposes either numeric injection flags or an options object.
const { InjectFlags, ɵɵdirectiveInject } = { ...angularCore } as any;
const self = InjectFlags ? /* istanbul ignore next: legacy Ivy suites */ InjectFlags.Self : { self: true };

// View Engine ignores injection flags on Injector.get. Its provider maps can include ancestors.
const hasLocalProvider = (injector: Injector, token: unknown): boolean => {
  type Providers = Record<string, { parent: unknown; provider: { token: unknown } }>;
  const node = (injector as { elDef?: { element: { publicProviders: Providers; allProviders: Providers } } }).elDef;
  if (!node) {
    return true;
  }

  return [node.element.publicProviders, node.element.allProviders].some(providers =>
    Object.keys(providers).some(key => providers[key].parent === node && providers[key].provider.token === token),
  );
};

const extractInjectableProxies = (injector: Injector | null | undefined, token: any): any[] => {
  if (!injector || !token || !hasLocalProvider(injector, token)) {
    return [];
  }

  try {
    // Some node injectors ignore numeric flags on get(). The constructor's
    // injection context honors them and keeps the lookup on the current node.
    // istanbul ignore next: legacy Ivy suites exercise numeric flags.
    if ('_tNode' in injector && InjectFlags) {
      return normalizeProxies(ɵɵdirectiveInject(token, InjectFlags.Self | InjectFlags.Optional));
    }
    return normalizeProxies(injector.get(token, [], self));
  } catch {
    return [];
  }
};

const extractUniqueProxies = (proxies: any[]): any[] => {
  const result: any[] = [];
  const known = new Set<any>();

  for (const proxy of proxies) {
    if (!proxy || known.has(proxy)) {
      continue;
    }
    known.add(proxy);
    result.push(proxy);
  }

  return result;
};

// connecting to NG_VALUE_ACCESSOR
const installValueAccessor = (accessors: any[], instance: any) => {
  for (const valueAccessor of accessors) {
    if (valueAccessor.instance || valueAccessor.target !== instance.__ngMocksCtor) {
      continue;
    }
    valueAccessor.instance = instance;
    helperMockService.mock(instance, 'registerOnChange');
    helperMockService.mock(instance, 'registerOnTouched');
    helperMockService.mock(instance, 'setDisabledState');
    helperMockService.mock(instance, 'writeValue');
    instance.__ngMocksConfig.isControlValueAccessor = true;
  }
};

// connecting to NG_VALIDATORS
// connecting to NG_ASYNC_VALIDATORS
const installValidator = (validators: any[], instance: any) => {
  for (const validator of validators) {
    if (!validator.instance && validator.target === instance.__ngMocksCtor) {
      validator.instance = instance;
      helperMockService.mock(instance, 'registerOnValidatorChange');
      helperMockService.mock(instance, 'validate');
      instance.__ngMocksConfig.isValidator = true;
    }
  }
};

const getProviders = (mock: { __annotations__: [Component] }): Provider[] => {
  // TestBed overrides replace the proxy tokens in the generated annotation.
  const [meta] = mock.__annotations__;

  return [...(meta.providers || []), ...(meta.viewProviders || [])];
};

export default (instance: any, ngControl: any, injector?: Injector | null): void => {
  setValueAccessor(instance, ngControl);

  try {
    if (ngControl || injector) {
      // Check ownership on Ivy nodes even with a control. Injectors without node
      // metadata can supply lazy proxies directly through the control's injector.
      const providers =
        ngControl && injector && !('_tNode' in injector) ? undefined : getProviders(instance.__ngMocksCtor);
      // Angular versions expose proxies through NgControl internals or injectable multi-token values.
      const extract = (token: unknown, ...values: unknown[]) => {
        const proxies: unknown[] = [];
        for (const value of values) {
          proxies.push(...normalizeProxies(value));
        }
        if (providers) {
          for (const provider of providers) {
            if ('useExisting' in provider && provider.provide === token) {
              proxies.push(...extractInjectableProxies(injector, provider.useExisting));
            }
          }
        } else {
          proxies.push(...extractInjectableProxies(injector, token));
        }

        return extractUniqueProxies(proxies);
      };
      installValueAccessor(
        extract(coreForm.NG_VALUE_ACCESSOR, ngControl?.valueAccessor, ngControl?.rawValueAccessors),
        instance,
      );
      installValidator(extract(coreForm.NG_VALIDATORS, ngControl?._rawValidators), instance);
      installValidator(extract(coreForm.NG_ASYNC_VALIDATORS, ngControl?._rawAsyncValidators), instance);
    }
  } catch {
    // nothing to do.
  }
};
