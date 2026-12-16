import { Component, Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import coreForm from '../common/core.form';
import { flatten } from '../common/core.helpers';
import { AnyDeclaration, AnyType } from '../common/core.types';
import { resolveForwardRef } from '../common/func.extract-forward-ref';
import { getNgType } from '../common/func.get-ng-type';
import { ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import {
  MockAsyncValidatorProxy,
  MockControlValueAccessorProxy,
  MockValidatorProxy,
} from '../common/mock-control-value-accessor-proxy';
import { getGlobalState } from '../common/ng-mocks-universe';
import { createResolveProvider } from '../mock-service/helper.resolve-provider';

import toExistingProvider from './to-existing-provider';
import toFactoryProvider from './to-factory-provider';

// Keep only the forward references that selected a bare provider or an alias on this class.
const selections = getGlobalState('mock:providerSelections', () => new WeakMap<object, Map<unknown, unknown>>());

const rememberSelection = (mock: object, input: unknown, value: unknown): void => {
  if (input !== value) {
    const selected = selections.get(mock) ?? new Map();
    selected.set(input, value);
    selections.set(mock, selected);
  }
};

export const hasChangedSelection = (mock: object, references: Map<unknown, unknown>): boolean => {
  for (const [input, value] of selections.get(mock) ?? []) {
    if (resolveForwardRef(input, references) !== value) {
      return true;
    }
  }
  return false;
};

export const isDeclarationProvider = (source: AnyType<unknown>, provider: unknown): boolean => {
  const type = typeof provider === 'function' && provider !== source && getNgType(provider);
  return !!type && type !== 'Injectable';
};

const processTokens = (sourceType: AnyType<unknown>, mockType: AnyType<any>, provide: AnyDeclaration<unknown>) => {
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

const processOwnUseExisting = (
  sourceType: AnyType<any>,
  mockType: AnyType<any>,
  entry: ModuleEntry,
  references: Map<unknown, unknown>,
) => {
  const { value: provider, token: provide } = entry;

  // Check tests/issue-302/test.spec.ts
  if (provide === coreForm.NgControl || provide === coreForm.FormControlDirective) {
    return undefined;
  }

  if (provider !== provide && 'useExisting' in provider) {
    const input = provider.useExisting;
    const target = resolveForwardRef(input, references);
    rememberSelection(mockType, input, target);
    if (target === sourceType) {
      const mockProvider = toExistingProvider(provide, mockType);

      return 'multi' in provider && provider.multi ? { ...mockProvider, multi: true } : mockProvider;
    }
  }

  return undefined;
};

const cloneList = (
  sourceType: AnyType<any>,
  mockType: AnyType<any>,
  providers: Provider[],
  resolveProvider: ReturnType<typeof createResolveProvider>,
  { afterImports, forwardRefs }: CoreDefStack<unknown, unknown>,
): {
  providers: Provider[];
  setControlValueAccessor?: boolean;
} => {
  const result: Provider[] = [];
  let setControlValueAccessor: boolean | undefined;

  for (const input of flatten(providers)) {
    const entry = resolveModuleEntry(input);
    const { value: provider, token: provide } = entry;
    rememberSelection(mockType, input, provider);
    if (provide === coreForm.NG_VALUE_ACCESSOR) {
      setControlValueAccessor = false;
    }
    const proxies = processTokens(sourceType, mockType, provide);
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
    const mock = processOwnUseExisting(sourceType, mockType, entry, forwardRefs) ?? resolveProvider(provider);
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
  const local = cloneList(source, mock, meta.providers ?? [], resolve, resolutions);
  local.providers.push(toExistingProvider(source, mock));
  const view = cloneList(source, mock, meta.viewProviders ?? [], resolve, resolutions);
  return { ...local, viewProviders: view.providers };
};
