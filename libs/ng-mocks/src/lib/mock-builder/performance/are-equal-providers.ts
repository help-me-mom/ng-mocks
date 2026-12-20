import { flatten, getDependencyFlag, getDependencyList, ownKeys } from '../../common/core.helpers';
import { isForwardReference, resolveForwardRef } from '../../common/func.extract-forward-ref';
import getFunctionSource from '../../common/func.get-function-source';
import { ModuleEntry } from '../../common/func.resolve-module-entry';
import {
  getProviderRecipeKey,
  getProviderSource,
  hasCompetingRecipes,
  noData,
  originalProvider,
  readData,
  recipeKeys,
  snapshotRecipe,
} from '../../common/func.resolve-provider';
import { getGlobalState } from '../../common/ng-mocks-universe';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';

import areEqualMaps from './are-equal-maps';
import equalVariables from './equal-variables';

// Compare the token Angular will inject without invoking a token getter on a cached recipe.
const resolveDependency = (input: unknown, references: Map<unknown, unknown>) => {
  const dep = resolveForwardRef(
    input && typeof input === 'object' && getDependencyFlag(input) === 'Inject' ? readData(input, 'token') : input,
    references,
  );
  return Array.isArray(dep) ? getDependencyList(dep, references) : dep;
};

const copyDependency = (input: unknown, references: Map<unknown, unknown>): unknown => {
  const dep = resolveDependency(input, references);
  if (!Array.isArray(dep)) {
    return dep;
  }
  const copy: unknown[] = [];
  for (let index = 0; index < dep.length; index += 1) {
    copy.push(copyDependency(dep[index], references));
  }
  return copy;
};

// Angular can invoke the factory as a method. Track changes to its receiver.
const factoryKeys = ['provide', 'multi', 'deps', 'useFactory'];
const factoryReceivers = getGlobalState(
  'provider:factoryReceivers',
  () => new WeakMap<object, ReturnType<typeof getFactoryFields>>(),
);

const getFactoryFields = (recipe: object, references: Map<unknown, unknown>) => {
  const fields = new Map<string, unknown>();
  const extra = new Map<string | symbol, PropertyDescriptor | undefined>();
  const keys = ownKeys(recipe);
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    const descriptor = Object.getOwnPropertyDescriptor(recipe, key);
    if (typeof key === 'symbol' || factoryKeys.indexOf(key) === -1 || !descriptor || !('value' in descriptor)) {
      // The same receiver can change between builds. Compare its own fields without invoking getters.
      extra.set(key, descriptor);
      continue;
    }
    const { value } = descriptor;
    fields.set(key, key === 'deps' && Array.isArray(value) ? getDependencyList(value, references) : value);
  }
  return { fields, extra, prototype: Object.getPrototypeOf(recipe) };
};

interface WrapperSelection {
  wrapperProviders: ReadonlySet<object>;
  moduleEntries: ReadonlyMap<unknown, ModuleEntry>;
  wrapperSelections: Map<object, ModuleEntry>;
}

// Root discovery reads the active dependency getter. Rebuild when its result cannot be compared safely.
const readDependencies = (provider: object) => {
  const key = getProviderRecipeKey(provider, 'data');
  if ('deps' in provider && key !== 'useValue' && key !== 'useExisting') {
    return readData(originalProvider(provider), 'deps');
  }
  return undefined;
};

export const snapshotProvider = <T>(input: T, references: Map<unknown, unknown>, wrappers?: WrapperSelection): T => {
  const provider: T = resolveForwardRef(input, references);
  if (Array.isArray(provider)) {
    const entries: unknown[] = [];
    for (let index = 0; index < provider.length; index += 1) {
      entries.push(snapshotProvider(provider[index], references, wrappers));
    }
    return entries as T;
  }
  if (!provider || typeof provider !== 'object' || !('provide' in provider)) {
    return provider;
  }
  const entry = wrappers?.moduleEntries.get(provider);
  if (entry && wrappers && !wrappers.wrapperProviders.has(originalProvider(provider))) {
    // Keep the shape of a mocked or superseded recipe. The real dependencies stay unread.
    const original = originalProvider(provider);
    const mock: Record<string, unknown> = { provide: entry.token };
    for (let index = 0; index < recipeKeys.length; index += 1) {
      const key = recipeKeys[index];
      if (key in provider) {
        mock[key] = readData(original, key);
      }
    }
    wrappers.wrapperSelections.set(mock, entry);
    return mock as T;
  }
  const snapshot = snapshotRecipe(provider, entry);
  if (entry && wrappers) {
    wrappers.wrapperSelections.set(snapshot, entry);
  }
  const key = getProviderRecipeKey(provider, 'data');
  if (key === 'useFactory') {
    // Keep what the factory can read even if the caller mutates this recipe.
    factoryReceivers.set(snapshot, getFactoryFields(originalProvider(provider), references));
  }
  snapshot.provide = resolveForwardRef(snapshot.provide, references);
  if (key === 'useClass' || key === 'useExisting') {
    snapshot[key] = resolveForwardRef(snapshot[key], references);
  }
  if ('deps' in provider) {
    const deps = readDependencies(provider);
    snapshot.deps = Array.isArray(deps) ? copyDependency(deps, references) : deps;
  }
  return snapshot as T;
};

const areEqualDependencies = (source: unknown, input: unknown, references?: Map<unknown, unknown>): boolean => {
  const destination = references ? resolveDependency(input, references) : input;
  if (source === destination) {
    return source !== noData;
  }
  if (!Array.isArray(source) || !Array.isArray(destination) || source.length !== destination.length) {
    return false;
  }

  for (let index = 0; index < source.length; index += 1) {
    const dependency = references ? destination[index] : readData(destination, index);
    if (!areEqualDependencies(source[index], dependency, references)) {
      return false;
    }
  }

  return true;
};

// Only unambiguous arrow signatures guarantee a lexical receiver.
const isArrowFactory = (factory: unknown): boolean =>
  typeof factory === 'function' && /^(?:[\w$]+|\([\w$,\s]*\))\s*=>/.test(getFunctionSource(factory));

// A cached module retains its original recipe. Compare plain fields without
// invoking a stale getter or resolving a previous alias or class again.
const matchesDataRecipe = (
  recipe: object,
  snapshot: Record<string, unknown>,
  keys = ['provide', 'multi', 'deps', ...recipeKeys],
): boolean => {
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    if (key in recipe || key in snapshot) {
      const field = readData(recipe, key);
      const matches = key === 'deps' ? areEqualDependencies(snapshot[key], field) : Object.is(field, snapshot[key]);
      if (!(key in snapshot) || field === noData || !matches) {
        return false;
      }
    }
  }
  return true;
};

const matchesFlag = (recipe: object, key: 'multi' | 'deps', selected?: boolean) => {
  if (selected === undefined) {
    return true;
  }
  const value = key in recipe ? readData(recipe, key) : undefined;
  return value !== noData && !!value === selected;
};

const matchesMockSource = (
  entry: ModuleEntry,
  snapshot: Record<string, unknown>,
  provider: Record<string, unknown>,
): boolean => {
  const first = originalProvider(entry.value);
  const next = originalProvider(provider);
  // Only the generated factory can read a lazy getter or resolve a forwarded implementation.
  if (entry.mockSource && entry.mockSource !== 'useValue' && isForwardReference(snapshot[entry.mockSource])) {
    return false;
  }
  if (first === next) {
    // A generated mock retains raw fields. Kept providers compare their resolved targets instead.
    const keys = hasCompetingRecipes(next) ? recipeKeys : entry.mockSource && [entry.mockSource];
    if (keys && !matchesDataRecipe(next, snapshot, keys)) {
      return false;
    }
    for (let index = 0; index < recipeKeys.length; index += 1) {
      const key = recipeKeys[index];
      if (key in snapshot !== key in provider) {
        return false;
      }
    }
  } else if (
    entry.superseded ||
    !matchesDataRecipe(first, snapshot, recipeKeys) ||
    !matchesDataRecipe(next, snapshot, recipeKeys)
  ) {
    return false;
  }
  return true;
};

const matchesSelection = (
  entry: ModuleEntry,
  snapshot: Record<string, unknown>,
  provider: Record<string, unknown>,
  references: Map<unknown, unknown>,
): boolean => {
  const next = originalProvider(provider);
  if (
    entry.token !== provider.provide ||
    !matchesFlag(next, 'multi', entry.multi) ||
    !matchesFlag(next, 'deps', entry.hasDeps)
  ) {
    return false;
  }
  // The new build selects dynamic getters. A comparison must not read them first.
  if ('useExisting' in entry) {
    const alias = readData(next, 'useExisting');
    if (!!entry.rawAlias !== !!alias || entry.useExisting !== resolveForwardRef(alias, references)) {
      return false;
    }
  }
  return (
    !('useClass' in entry) ||
    !('useClass' in snapshot) ||
    entry.useClass === resolveForwardRef(readData(next, 'useClass'), references)
  );
};

const areEqualProviderDefs = (
  source: unknown,
  destination: unknown,
  references: Map<unknown, unknown>,
  entry?: ModuleEntry,
): boolean => {
  if (source === destination) {
    return true;
  }
  if (!source || !destination || typeof source !== 'object' || typeof destination !== 'object') {
    return false;
  }

  const sourceDef = source as Record<string, unknown>;
  const destinationDef = destination as Record<string, unknown>;
  // Resolving a forwarded token creates a new wrapper even for the same recipe.
  const original = getProviderSource(source);
  if (entry) {
    if (!original && !matchesMockSource(entry, sourceDef, destinationDef)) {
      return false;
    }
    // Kept recipes must also match their full Angular registration below.
    const matches = matchesSelection(entry, sourceDef, destinationDef, references);
    if (!matches || !original) {
      return matches;
    }
  }
  if (original) {
    const first = originalProvider(original);
    const next = originalProvider(destination);
    if (first !== next) {
      for (let index = 0; index < recipeKeys.length; index += 1) {
        const key = recipeKeys[index];
        if (key in sourceDef) {
          return (
            (!('useFactory' in sourceDef) || isArrowFactory(sourceDef.useFactory)) &&
            matchesDataRecipe(first, sourceDef) &&
            matchesDataRecipe(next, sourceDef)
          );
        }
      }
      return false;
    }
  }
  const key = getProviderRecipeKey(destinationDef, 'data');
  if (key === 'useFactory' && 'useFactory' in sourceDef) {
    const previous = factoryReceivers.get(source) ?? getFactoryFields(originalProvider(source), references);
    const current = getFactoryFields(originalProvider(destination), references);
    if (
      previous.prototype !== current.prototype ||
      !areEqualMaps(previous.extra, current.extra, equalVariables) ||
      !areEqualMaps(previous.fields, current.fields, areEqualDependencies)
    ) {
      return false;
    }
  }
  if (
    sourceDef.provide !== resolveForwardRef(destinationDef.provide, references) ||
    sourceDef.multi === noData ||
    sourceDef.multi !== ('multi' in destinationDef ? readData(originalProvider(destination), 'multi') : undefined) ||
    !areEqualDependencies(sourceDef.deps, readDependencies(destination), references)
  ) {
    return false;
  }
  if (key !== getProviderRecipeKey(sourceDef)) {
    return false;
  }
  if (key) {
    // Rebuild for a getter without consuming it during cache comparison.
    if (key === 'useFactory') {
      const descriptor = helperExtractPropertyDescriptor(originalProvider(destination), key);
      return key in sourceDef && !!descriptor && 'value' in descriptor && sourceDef[key] === descriptor.value;
    }
    const value = entry ? destinationDef[key] : readData(originalProvider(destination), key);
    const current = key === 'useClass' || key === 'useExisting' ? resolveForwardRef(value, references) : value;
    return value !== noData && key in sourceDef && key in destinationDef && Object.is(sourceDef[key], current);
  }

  // Two constructor providers with the same token are distinct registrations.
  return originalProvider(source) === originalProvider(destination);
};

// Imports keep their original registrations across builds.
export const createProviderMatches = (
  moduleProviders: ReadonlySet<object> = new Set(),
  references = new Map<unknown, unknown>(),
  wrapperSelections?: ReadonlyMap<unknown, ModuleEntry>,
) => ({
  previous: new Map<object, object>(),
  requested: new Set<object>(),
  moduleProviders,
  references,
  wrapperSelections,
});

export default (
  prototype: unknown,
  source: unknown,
  { previous, requested, moduleProviders, references, wrapperSelections } = createProviderMatches(),
): boolean => {
  if (Array.isArray(prototype) !== Array.isArray(source)) {
    return false;
  }

  const [prototypeDefs, thisDefs] = [flatten(prototype), flatten(source)];
  if (prototypeDefs.length !== thisDefs.length) {
    return false;
  }

  for (let index = 0; index < prototypeDefs.length; index += 1) {
    const snapshot = prototypeDefs[index];
    const current = resolveForwardRef(thisDefs[index], references);
    if (!areEqualProviderDefs(snapshot, current, references, wrapperSelections?.get(snapshot))) {
      return false;
    }
    // Each repeated multi recipe must match the same object across all provider lists.
    if (typeof snapshot === 'object' && snapshot && 'multi' in snapshot && snapshot.multi) {
      const first = originalProvider(snapshot);
      const next = originalProvider(current);
      if (first !== next && (moduleProviders.has(first) || moduleProviders.has(next))) {
        return false;
      }
      if (previous.has(first) ? previous.get(first) !== next : requested.has(next)) {
        return false;
      }
      previous.set(first, next);
      requested.add(next);
    }
  }

  return true;
};
