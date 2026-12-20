import { FactoryProvider, NgModule, Provider } from '@angular/core';

import helperCreateClone from '../mock-service/helper.create-clone';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { trackValue } from '../mock-service/helper.track-values';

import compilerModule from './core.compiler-module';
import { resolveForwardRef } from './func.extract-forward-ref';
import type { ModuleEntry } from './func.resolve-module-entry';
import { getGlobalState } from './ng-mocks-universe';

export const recipeKeys = ['useValue', 'useClass', 'useFactory', 'useExisting'];
export const providerKeys = ['multi', 'deps', ...recipeKeys];
const sources = getGlobalState('provider:sources', () => new WeakMap<object, object>());

// A builder resolves the provider key before Angular invokes its mock factory.
type ForwardedFactory = { token: unknown; resolve: (token: unknown) => FactoryProvider['useFactory'] };
export const forwardedFactories = getGlobalState('provider:forwarded', () => new WeakMap<object, ForwardedFactory>());

export const getProviderSource = (provider: object) => sources.get(provider);

const canShareRecipe = (source: object): source is Provider & { multi: unknown } => {
  if (!('provide' in source) || !('multi' in source) || 'useValue' in source) {
    return false;
  }
  // Angular selects the factory before the alias, even when both keys are present.
  if ('useExisting' in source && !('useFactory' in source || 'useClass' in source)) {
    return false;
  }
  // An explicit false is a singleton. Leave dynamic flags for Angular to read.
  const multi = helperExtractPropertyDescriptor(source, 'multi');
  return !(multi && 'value' in multi) || !!multi.value;
};

export const getSharedSource = (provider: object) => {
  const source = getProviderSource(provider);
  return source && canShareRecipe(source) ? source : undefined;
};

// Angular uses a multi recipe as its instance key. Only share it with an active registration.
export const shareProviderRecipes = (
  providers: NonNullable<NgModule['providers']>,
  moduleProviders?: ReadonlySet<object>,
): void => {
  for (let index = 0; index < providers.length; index += 1) {
    const source = getSharedSource(providers[index]);
    if (source && (!moduleProviders || moduleProviders.has(source)) && source.multi) {
      providers[index] = source;
    }
  }
};

export const originalProvider = (provider: object): Record<string, unknown> => {
  const source = sources.get(provider);
  return source ? originalProvider(source) : (provider as Record<string, unknown>);
};

// An accessor or a missing field must never match an explicit undefined.
export const noData = {};
export const readData = (source: object, key: string | number): unknown => {
  const field = Object.getOwnPropertyDescriptor(source, key);
  return field && 'value' in field ? field.value : noData;
};

export const getProviderConstructor = (token: unknown) =>
  typeof token === 'function' && 'ɵfac' in token ? token : undefined;

// An implicit constructor also competes with an optional alias or factory.
export const hasCompetingRecipes = (provider: object): boolean =>
  ('useFactory' in provider && ('useExisting' in provider || 'useClass' in provider)) ||
  ('useExisting' in provider && ('useClass' in provider || 'deps' in provider));

// A forward reference can return an empty string. Preserve the field before resolving it.
interface Selection {
  rawAlias?: unknown;
  rawClass?: unknown;
}

export const readProviderTarget = (
  provider: object,
  key: 'useExisting' | 'useClass',
  selection?: Selection,
  remember = true,
) => {
  const field = key === 'useExisting' ? 'rawAlias' : 'rawClass';
  if (selection && field in selection) {
    return selection[field];
  }
  const recipe: { useExisting?: unknown; useClass?: unknown } = provider;
  const target = recipe[key];
  if (selection && remember) {
    selection[field] = target;
  }
  return target;
};

export const getProviderRecipeKey = (provider: object, mode?: 'data' | 'constructor', selection?: Selection) => {
  // Ivy checks for a value first. View Engine selects class, factory, alias, then value.
  const value = 'useValue' in provider;
  if (value && 'ɵmod' in compilerModule) {
    return 'useValue';
  }
  const competing = value || mode === 'constructor' || hasCompetingRecipes(provider);
  // istanbul ignore if: View Engine compatibility suites
  if (
    'useClass' in provider &&
    !('ɵmod' in compilerModule) &&
    (!competing || mode === 'data' || readProviderTarget(provider, 'useClass', selection))
  ) {
    return 'useClass';
  }
  // Only an active choice between strategies depends on the factory getter.
  if (mode !== 'data' && competing && 'useFactory' in provider) {
    trackValue(originalProvider(provider), ['useFactory']);
  }
  if (
    'useFactory' in provider &&
    (!competing || (mode === 'data' ? readData(originalProvider(provider), 'useFactory') : provider.useFactory))
  ) {
    return 'useFactory';
  }
  if (
    'useExisting' in provider &&
    ((!value && mode !== 'constructor' && !('useClass' in provider || 'deps' in provider)) ||
      (mode === 'data'
        ? readData(originalProvider(provider), 'useExisting')
        : readProviderTarget(provider, 'useExisting', selection)))
  ) {
    return 'useExisting';
  }
  // istanbul ignore if: View Engine compatibility suites
  if (value) {
    return 'useValue';
  }
  return 'useClass' in provider ? 'useClass' : undefined;
};

export const snapshotRecipe = (provider: { provide: unknown }, entry?: ModuleEntry) => {
  const snapshot: Record<string, unknown> = { provide: provider.provide };
  const source = originalProvider(provider);
  const keys =
    'useValue' in source && getProviderRecipeKey(source, 'data') === 'useValue' ? ['multi', 'useValue'] : providerKeys;
  const competing = hasCompetingRecipes(source) || getProviderConstructor(snapshot.provide);
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    // Keep competing fields for comparison without executing the getters used by discovery.
    if (key !== 'deps' && key in source) {
      // Reuse the selection that kept this recipe. A second getter read can select a different service.
      if ((!entry && key !== 'useFactory') || (competing && key !== 'multi')) {
        // A direct provider's getter belongs to Angular or dependency discovery.
        snapshot[key] = readData(source, key);
      } else if (key === 'multi' && entry && 'rawMulti' in entry) {
        // An omitted MockProvider flag is undefined, even though its policy is single.
        snapshot[key] = entry.rawMulti;
      } else {
        snapshot[key] =
          entry && (key === 'useClass' || key === 'useExisting') && key in entry ? entry[key] : source[key];
      }
    }
  }
  sources.set(snapshot, provider);
  return snapshot;
};

// Keep the resolved token stable without reading values of excluded or superseded recipes.
const resolveRecipe = (provider: Record<string, unknown>, token: unknown, provide: unknown) => {
  const copy = { provide };
  let factory: unknown;
  for (let index = 0; index < providerKeys.length; index += 1) {
    const key = providerKeys[index];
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
        if (!factory) {
          const current = provider[key];
          const forwarded = typeof current === 'function' && forwardedFactories.get(current);
          factory =
            forwarded && forwarded.token === token
              ? forwarded.resolve(provide)
              : current && helperCreateClone(current, copy, provider);
        }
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
    // Keep the first key stable. Restore shared multi recipes once the active imports are known.
    const key = helperExtractPropertyDescriptor(provider, 'provide');
    if (provide !== token || !key || key.get) {
      const copy = resolveRecipe(provider, token, provide);
      resolved.set(provider, copy);
      return copy;
    }
  }
  return provider;
};
