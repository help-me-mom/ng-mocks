import { Provider } from '@angular/core';

import { getMultiMock, isMultiProvider, ModuleEntry } from '../common/func.resolve-module-entry';
import { getSharedSource, originalProvider } from '../common/func.resolve-provider';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { remapProviderValue } from '../mock-service/helper.resolve-provider';

export interface GutsValues {
  ownedProviders: Provider[][];
  sharedProviders: Provider[][];
  keptValues: Map<object, ModuleEntry>;
  values: Map<object, object>;
}

// Only rewrite lists created here. Kept modules and caller-owned wrappers retain their own recipes.
export const trackProviderList = ({ ownedProviders, sharedProviders }: GutsValues, providers: Provider[]): void => {
  ownedProviders.push(providers);
  for (const provider of providers) {
    if (getSharedSource(provider)) {
      sharedProviders.push(providers);
      return;
    }
  }
};

export const rememberKeptValue = (data: GutsValues, entry: ModuleEntry) => {
  const descriptor = helperExtractPropertyDescriptor(originalProvider(entry.value), 'useValue');
  if (descriptor && 'value' in descriptor) {
    data.keptValues.set(entry.value, entry);
    return true;
  }
  return false;
};

// A value can precede the declaration it references. Resolve it after the last
// import and preserve shared values across the unpacked provider lists.
export const remapKeptValues = ({ keptValues, ownedProviders, values }: GutsValues) => {
  const recipes = new Map<object, Provider>();
  for (const [provider, entry] of keptValues) {
    const recipe = remapProviderValue(entry, provider, values);
    if (recipe !== provider) {
      recipes.set(provider, isMultiProvider(entry) ? getMultiMock(entry, recipe) : recipe);
    }
  }
  for (const list of ownedProviders) {
    for (let index = 0; index < list.length; index += 1) {
      list[index] = recipes.get(list[index]) ?? list[index];
    }
  }
};
