import { NgModule, Provider } from '@angular/core';

import helperCreateClone from '../mock-service/helper.create-clone';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';

import { resolveForwardRef } from './func.extract-forward-ref';
import { getGlobalState } from './ng-mocks-universe';

export const recipeKeys = ['useValue', 'useClass', 'useFactory', 'useExisting'];
export const providerKeys = ['multi', 'deps', ...recipeKeys];
const sources = getGlobalState('provider:sources', () => new WeakMap<object, object>());

export const getProviderSource = (provider: object) => sources.get(provider);

export const canShareRecipe = (source: object): source is Provider & { multi: unknown } =>
  'provide' in source && 'multi' in source && !('useValue' in source) && !('useExisting' in source);

// Angular uses a multi recipe as its instance key. Only share it with an active registration.
export const shareProviderRecipes = (
  providers: NonNullable<NgModule['providers']>,
  moduleProviders: ReadonlySet<object>,
): void => {
  for (let index = 0; index < providers.length; index += 1) {
    const source = getProviderSource(providers[index]);
    if (source && moduleProviders.has(source) && canShareRecipe(source) && source.multi) {
      providers[index] = source;
    }
  }
};

export const originalProvider = (provider: object): Record<string, unknown> => {
  const source = sources.get(provider);
  return source ? originalProvider(source) : (provider as Record<string, unknown>);
};

export const snapshotRecipe = (provider: { provide: unknown }) => {
  const snapshot: Record<string, unknown> = { provide: provider.provide };
  const source = originalProvider(provider);
  for (const key of providerKeys) {
    if (key in source) {
      snapshot[key] = source[key];
    }
  }
  sources.set(snapshot, provider);
  return snapshot;
};

// Keep the resolved token stable without reading values of excluded or superseded recipes.
const resolveRecipe = (provider: Record<string, unknown>, provide: unknown) => {
  const copy = { provide };
  let factory: unknown;
  for (const key of providerKeys) {
    if (!(key in provider)) {
      continue;
    }
    helperDefinePropertyDescriptor(copy, key, {
      enumerable: true,
      get: () => {
        if (key !== 'useFactory') {
          return provider[key];
        }
        // Keep the receiver and the descriptor stable when Angular first reads the factory.
        factory ??= helperCreateClone(provider[key], copy, provider);
        return factory;
      },
    });
  }
  sources.set(copy, provider);
  return copy;
};

export default (input: unknown, resolved: Map<object, object>, references?: Map<unknown, unknown>) => {
  const provider = resolveForwardRef(input, references);
  if (provider && typeof provider === 'object' && 'provide' in provider) {
    // Angular uses a multi provider itself as the key for its instance.
    if (resolved.has(provider)) {
      return resolved.get(provider);
    }
    const token = provider.provide;
    const provide = resolveForwardRef(token, references);
    if (provide !== token) {
      const copy = resolveRecipe(provider, provide);
      resolved.set(provider, copy);
      return copy;
    }
  }
  return provider;
};
