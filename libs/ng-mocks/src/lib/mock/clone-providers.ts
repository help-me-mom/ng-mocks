import { Component, Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import coreForm from '../common/core.form';
import { flatten } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { AnyDeclaration, AnyType } from '../common/core.types';
import { getNgType } from '../common/func.get-ng-type';
import { NgModuleWithProviders } from '../common/func.is-ng-module-def-with-providers';
import {
  getModuleProviders,
  getProviderAlias,
  getProviderTarget,
  getSelectedRecipe,
  hasProviderDeps,
  isMultiProvider,
  ModuleEntry,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import { getProviderRecipeKey } from '../common/func.resolve-provider';
import {
  MockAsyncValidatorProxy,
  MockControlValueAccessorProxy,
  MockValidatorProxy,
} from '../common/mock-control-value-accessor-proxy';
import ngMocksUniverse, { getDeclarationConfig, getGlobalState } from '../common/ng-mocks-universe';
import { createResolveProvider, getProviderOverride } from '../mock-service/helper.resolve-provider';

import toExistingProvider from './to-existing-provider';
import toFactoryProvider from './to-factory-provider';

// Compare the current recipes in their original scopes. An old reference can have been removed.
const selections = getGlobalState(
  'mock:providerSelections',
  () => new WeakMap<object, { providers: ModuleEntry[]; viewProviders: ModuleEntry[] }>(),
);

const isDeclarationProvider = (source: AnyType<unknown>, provider: unknown): boolean => {
  const type = typeof provider === 'function' && provider !== source && getNgType(provider);
  return !!type && type !== 'Injectable';
};

// A recipe can change in place. Check its fields without invoking getters.
const getRecipeKey = ({ value, token }: ModuleEntry) =>
  value === token ? undefined : getProviderRecipeKey(value, 'data');

export const getProviderEntry = (input: unknown): ModuleEntry => {
  const entry = resolveModuleEntry(input);
  entry.recipe = getRecipeKey(entry);
  return entry;
};

export type ProviderSource = unknown[] | NgModuleWithProviders;

// Keep even an empty list. A later call can add a provider to that same array.
export const rememberProviderList = (
  list: ProviderSource | undefined,
  entries: ModuleEntry[] = [],
): ModuleEntry[] | undefined => {
  const choices = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  if (!choices || !list) {
    return undefined;
  }
  choices.providers ??= new Map();
  choices.providers.set(list, entries);
  return entries;
};

// A mock factory can capture a class or alias before resolving its forward reference.
const hasChangedRecipe = (before: ModuleEntry, current: ModuleEntry) => {
  if (!('selectedRecipe' in before)) {
    return false;
  }
  if (before.selectedRecipe !== getSelectedRecipe(current)) {
    return true;
  }
  const key = before.mockSource;
  if (!key || key === 'useValue' || key in before) {
    return false;
  }
  const field = key === 'useClass' ? 'rawClass' : 'rawAlias';
  return before[field] !== current[field];
};

export const hasChangedList = (
  list: ProviderSource,
  previous: ModuleEntry[] = [],
  source?: AnyType<unknown>,
): boolean => {
  // An imported wrapper can replace its entire list without changing the original array.
  const providers = flatten(Array.isArray(list) ? list : (getModuleProviders(resolveModuleEntry(list)) ?? []));
  if (previous.length !== providers.length) {
    return true;
  }
  for (let index = 0; index < previous.length; index += 1) {
    const before = previous[index];
    const current = resolveModuleEntry(providers[index]);
    if (
      before.value !== current.value ||
      before.token !== current.token ||
      (source && isDeclarationProvider(source, current.value)) ||
      before.recipe !== getRecipeKey(current) ||
      hasChangedRecipe(before, current) ||
      ('multi' in before && before.multi !== isMultiProvider(current)) ||
      ('useExisting' in before &&
        (!!before.rawAlias !== !!getProviderAlias(current) ||
          before.useExisting !== getProviderTarget(current, 'useExisting'))) ||
      ('hasDeps' in before && before.hasDeps !== hasProviderDeps(current)) ||
      ('useClass' in before && before.useClass !== getProviderTarget(current, 'useClass'))
    ) {
      return true;
    }
  }
  return false;
};

export const hasChangedSelection = (source: AnyType<unknown>, mock: object): boolean => {
  const previous = selections.get(mock);
  const meta = coreReflectDirectiveResolve(source);
  // Only a new module context can select a different bare class through its imports.
  return (
    hasChangedList(meta.providers ?? [], previous?.providers, source) ||
    hasChangedList(meta.viewProviders ?? [], previous?.viewProviders, source)
  );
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

const processOwnUseExisting = (sourceType: AnyType<any>, mockType: AnyType<any>, entry: ModuleEntry) => {
  const { token: provide } = entry;

  // Check tests/issue-302/test.spec.ts
  if (
    !entry.recipe ||
    !('useExisting' in entry.value) ||
    provide === coreForm.NgControl ||
    provide === coreForm.FormControlDirective
  ) {
    return undefined;
  }

  // An implicit mock from a shallow parent must not replace the child's own instance.
  const override = !getDeclarationConfig(provide)?.__internal && getProviderOverride(provide);
  if (override || getProviderTarget(entry, 'useExisting') !== sourceType) {
    return undefined;
  }

  const mockProvider = toExistingProvider(provide, mockType);
  return isMultiProvider(entry) ? { ...mockProvider, multi: true } : mockProvider;
};

const cloneList = (
  sourceType: AnyType<any>,
  mockType: AnyType<any>,
  providers: Provider[],
  resolveProvider: ReturnType<typeof createResolveProvider>,
  { afterImports }: CoreDefStack<unknown, unknown>,
  view = false,
): {
  entries: ModuleEntry[];
  providers: Provider[];
  setControlValueAccessor?: boolean;
} => {
  const entries: ModuleEntry[] = [];
  const result: Provider[] = [];
  let setControlValueAccessor: boolean | undefined;

  for (const input of flatten(providers)) {
    const entry = getProviderEntry(input);
    const { value: provider, token: provide } = entry;
    entries.push(entry);
    if (provide === coreForm.NG_VALUE_ACCESSOR) {
      setControlValueAccessor = false;
    }
    // Apply exclusions before creating form proxies or resolving a self alias.
    if (entry.recipe && ngMocksUniverse.isExcludedDef(provide)) {
      continue;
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
        result[index] = resolveProvider(provider, view) ?? [];
      });
      continue;
    }
    const mock = processOwnUseExisting(sourceType, mockType, entry) ?? resolveProvider(provider, view);
    if (mock) {
      result.push(mock);
    }
  }

  return {
    entries,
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
  const { entries, providers, setControlValueAccessor } = cloneList(
    source,
    mock,
    meta.providers ?? [],
    resolve,
    resolutions,
  );
  providers.push(toExistingProvider(source, mock));
  const view = cloneList(source, mock, meta.viewProviders ?? [], resolve, resolutions, true);
  if (entries.length > 0 || view.entries.length > 0) {
    selections.set(mock, { providers: entries, viewProviders: view.entries });
  }
  rememberProviderList(meta.providers, entries);
  rememberProviderList(meta.viewProviders, view.entries);
  return { providers, setControlValueAccessor, viewProviders: view.providers };
};
