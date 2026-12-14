import { Component, Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import coreForm from '../common/core.form';
import { flatten } from '../common/core.helpers';
import { AnyType } from '../common/core.types';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { getNgType } from '../common/func.get-ng-type';
import funcGetType from '../common/func.get-type';
import {
  MockAsyncValidatorProxy,
  MockControlValueAccessorProxy,
  MockValidatorProxy,
} from '../common/mock-control-value-accessor-proxy';
import { createResolveProvider } from '../mock-service/helper.resolve-provider';

import toExistingProvider from './to-existing-provider';
import toFactoryProvider from './to-factory-provider';

export const isDeclarationProvider = (source: AnyType<unknown>, input: unknown): boolean => {
  const provider = funcExtractForwardRef(input);
  const type = typeof provider === 'function' && provider !== source && getNgType(provider);
  return !!type && type !== 'Injectable';
};

const processTokens = (sourceType: AnyType<unknown>, mockType: AnyType<any>, provider: any) => {
  const provide = funcGetType(provider);
  if (coreForm.NG_VALIDATORS && provide === coreForm.NG_VALIDATORS) {
    return toFactoryProvider(provide, () => new MockValidatorProxy(mockType));
  }
  if (coreForm.NG_ASYNC_VALIDATORS && provide === coreForm.NG_ASYNC_VALIDATORS) {
    return toFactoryProvider(provide, () => new MockAsyncValidatorProxy(mockType));
  }
  if (coreForm.NG_VALUE_ACCESSOR && provide === coreForm.NG_VALUE_ACCESSOR) {
    return toFactoryProvider(provide, () => new MockControlValueAccessorProxy(mockType, sourceType));
  }

  return undefined;
};

const processOwnUseExisting = (sourceType: AnyType<any>, mockType: AnyType<any>, provider: any) => {
  const provide = funcGetType(provider);

  // Check tests/issue-302/test.spec.ts
  if (provide === coreForm.NgControl || provide === coreForm.FormControlDirective) {
    return undefined;
  }

  if (provider !== provide && funcExtractForwardRef(provider.useExisting) === sourceType) {
    const mockProvider = toExistingProvider(provide, mockType);

    return provider.multi ? { ...mockProvider, multi: true } : mockProvider;
  }

  return undefined;
};

const cloneList = (
  sourceType: AnyType<any>,
  mockType: AnyType<any>,
  providers: Provider[],
  resolveProvider: ReturnType<typeof createResolveProvider>,
  afterImports?: Array<() => void>,
): {
  providers: Provider[];
  setControlValueAccessor?: boolean;
} => {
  const result: Provider[] = [];
  let setControlValueAccessor: boolean | undefined;

  for (const provider of flatten(providers)) {
    const provide = funcGetType(provider);
    if (provide === coreForm.NG_VALUE_ACCESSOR) {
      setControlValueAccessor = false;
    }
    const proxies = processTokens(sourceType, mockType, provider);
    if (proxies) {
      result.push(...proxies);
      continue;
    }
    if (afterImports && isDeclarationProvider(sourceType, provider)) {
      // An earlier sibling can exclude a class that this module imports. Reserve its position until then.
      const index = result.length;
      result.push([]);
      afterImports.push(() => {
        result[index] = resolveProvider(provider) ?? [];
      });
      continue;
    }
    const mock = processOwnUseExisting(sourceType, mockType, provider) ?? resolveProvider(provider);
    if (mock) {
      result.push(mock);
    }
  }

  return {
    providers: result,
    setControlValueAccessor,
  };
};

export default (
  source: AnyType<unknown>,
  mock: AnyType<unknown>,
  meta: Pick<Component, 'providers' | 'viewProviders'>,
  resolutions: CoreDefStack<any, any>,
) => {
  const resolve = createResolveProvider(resolutions);
  const local = cloneList(source, mock, meta.providers ?? [], resolve, resolutions.afterImports);
  local.providers.push(toExistingProvider(source, mock));
  const view = cloneList(source, mock, meta.viewProviders ?? [], resolve, resolutions.afterImports);
  return { ...local, viewProviders: view.providers };
};
