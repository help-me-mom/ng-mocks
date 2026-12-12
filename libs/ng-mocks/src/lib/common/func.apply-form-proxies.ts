import { Injector } from '@angular/core';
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

// Older Ivy versions require InjectFlags.Self. Newer versions only export InjectOptions.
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
    // Early Ivy ignores flags on NodeInjector.get. The constructor's injection
    // context still honors Self and Optional on these versions.
    // istanbul ignore next: Angular 9–13.
    if (Number(angularCore.VERSION.major) < 14 && '_tNode' in injector) {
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

// Angular forms expose lazy CVA and validator proxies in different places across
// versions, so collect both NgControl internals and injectable multi-token values.
const extractValueAccessors = (ngControl: any, injector: Injector | null | undefined): any[] =>
  extractUniqueProxies([
    ...normalizeProxies(ngControl?.valueAccessor),
    ...normalizeProxies(ngControl?.rawValueAccessors),
    ...extractInjectableProxies(injector, coreForm.NG_VALUE_ACCESSOR),
  ]);

const extractValidators = (
  ngControl: any,
  injector: Injector | null | undefined,
  property: string,
  token: any,
): any[] =>
  extractUniqueProxies([...normalizeProxies(ngControl?.[property]), ...extractInjectableProxies(injector, token)]);

// connecting to NG_VALUE_ACCESSOR
const installValueAccessor = (ngControl: any, instance: any, injector?: Injector | null) => {
  for (const valueAccessor of extractValueAccessors(ngControl, injector)) {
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

export default (instance: any, ngControl: any, injector?: Injector | null): void => {
  setValueAccessor(instance, ngControl);

  try {
    if (ngControl || injector) {
      installValueAccessor(ngControl, instance, injector);
      installValidator(extractValidators(ngControl, injector, '_rawValidators', coreForm.NG_VALIDATORS), instance);
      installValidator(
        extractValidators(ngControl, injector, '_rawAsyncValidators', coreForm.NG_ASYNC_VALIDATORS),
        instance,
      );
    }
  } catch {
    // nothing to do.
  }
};
