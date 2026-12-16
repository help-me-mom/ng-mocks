import { flatten, getDependencyFlag } from '../../common/core.helpers';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import getFunctionSource from '../../common/func.get-function-source';
import { getProviderSource, originalProvider, recipeKeys, snapshotRecipe } from '../../common/func.resolve-provider';
import { getGlobalState } from '../../common/ng-mocks-universe';

import areEqualMaps from './are-equal-maps';
import equalVariables from './equal-variables';

// Compare the token Angular will inject without invoking a token getter on a cached recipe.
const resolveDependency = (input: unknown, references: Map<unknown, unknown>) =>
  resolveForwardRef(
    input && typeof input === 'object' && getDependencyFlag(input) === 'Inject' ? readData(input, 'token') : input,
    references,
  );

// Keep raw references for the factory receiver and resolve tokens for the current build.
const copyDependency = (input: unknown, references?: Map<unknown, unknown>): unknown => {
  const dep = references ? resolveDependency(input, references) : input;
  if (!Array.isArray(dep)) {
    return dep;
  }
  const copy: unknown[] = [];
  for (const entry of dep) {
    copy.push(copyDependency(entry, references));
  }
  return copy;
};

// Angular can invoke the factory as a method. Track changes to its receiver.
const factoryKeys = ['provide', 'multi', 'deps', 'useFactory'];
const factoryReceivers = getGlobalState(
  'provider:factoryReceivers',
  () => new WeakMap<object, ReturnType<typeof getFactoryFields>>(),
);

const getFactoryFields = (recipe: object) => {
  const fields = new Map<string, unknown>();
  const extra = new Map<string | symbol, PropertyDescriptor | undefined>();
  for (const key of [...Object.getOwnPropertyNames(recipe), ...Object.getOwnPropertySymbols(recipe)]) {
    const descriptor = Object.getOwnPropertyDescriptor(recipe, key);
    if (typeof key === 'symbol' || factoryKeys.indexOf(key) === -1 || !descriptor || !('value' in descriptor)) {
      // The same receiver can change between builds. Compare its own fields without invoking getters.
      extra.set(key, descriptor);
      continue;
    }
    fields.set(key, key === 'deps' ? copyDependency(descriptor.value) : descriptor.value);
  }
  return { fields, extra, prototype: Object.getPrototypeOf(recipe) };
};

export const snapshotProvider = <T>(input: T, references: Map<unknown, unknown>): T => {
  const provider: T = resolveForwardRef(input, references);
  if (Array.isArray(provider)) {
    const entries: unknown[] = [];
    for (const entry of provider) {
      entries.push(snapshotProvider(entry, references));
    }
    return entries as T;
  }
  if (!provider || typeof provider !== 'object' || !('provide' in provider)) {
    return provider;
  }
  const snapshot = snapshotRecipe(provider);
  if ('useFactory' in snapshot) {
    // Keep what the factory can read even if the caller mutates this recipe.
    const receiver = getFactoryFields(originalProvider(provider));
    const { fields } = receiver;
    if (fields.has('deps')) {
      // Resolve the copy below so a dependency getter runs only once.
      snapshot.deps = fields.get('deps');
    }
    factoryReceivers.set(snapshot, receiver);
  }
  snapshot.provide = resolveForwardRef(snapshot.provide, references);
  if ('useClass' in snapshot) {
    snapshot.useClass = resolveForwardRef(snapshot.useClass, references);
  }
  if ('useExisting' in snapshot) {
    snapshot.useExisting = resolveForwardRef(snapshot.useExisting, references);
  }
  if ('deps' in snapshot && Array.isArray(snapshot.deps)) {
    snapshot.deps = copyDependency(snapshot.deps, references);
  }
  return snapshot as T;
};

// An accessor or a missing field must never match an explicit undefined.
const noData = {};
const readData = (source: object, key: string | number): unknown => {
  const field = Object.getOwnPropertyDescriptor(source, key);
  return field && 'value' in field ? field.value : noData;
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
const matchesDataRecipe = (recipe: object, snapshot: Record<string, unknown>): boolean => {
  for (const key of ['provide', 'multi', 'deps', ...recipeKeys]) {
    if (key in recipe || key in snapshot) {
      const field = readData(recipe, key);
      const matches = key === 'deps' ? areEqualDependencies(snapshot[key], field) : Object.is(field, snapshot[key]);
      if (!(key in snapshot) || !matches) {
        return false;
      }
    }
  }
  return true;
};

const areEqualProviderDefs = (source: unknown, destination: unknown, references: Map<unknown, unknown>): boolean => {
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
  if (original) {
    const first = originalProvider(original);
    const next = originalProvider(destination);
    if (first !== next) {
      for (const key of recipeKeys) {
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
  let fields: Map<string, unknown> | undefined;
  if ('useFactory' in sourceDef) {
    const previous = factoryReceivers.get(source) ?? getFactoryFields(originalProvider(source));
    const current = getFactoryFields(originalProvider(destination));
    fields = current.fields;
    if (
      previous.prototype !== current.prototype ||
      !areEqualMaps(previous.extra, current.extra, equalVariables) ||
      !areEqualMaps(previous.fields, fields, areEqualDependencies)
    ) {
      return false;
    }
  }
  if (
    sourceDef.provide !== resolveForwardRef(destinationDef.provide, references) ||
    sourceDef.multi !== destinationDef.multi ||
    !areEqualDependencies(sourceDef.deps, fields?.has('deps') ? fields.get('deps') : destinationDef.deps, references)
  ) {
    return false;
  }
  for (const key of recipeKeys) {
    if (key in sourceDef || key in destinationDef) {
      if (key === 'useFactory') {
        const second = originalProvider(destination);
        return key in sourceDef && key in second && sourceDef[key] === second[key];
      }
      // A function supplied as a value or factory is data, even if it is a forward reference.
      const current =
        key === 'useClass' || key === 'useExisting'
          ? resolveForwardRef(destinationDef[key], references)
          : destinationDef[key];
      return key in sourceDef && key in destinationDef && Object.is(sourceDef[key], current);
    }
  }

  // Two constructor providers with the same token are distinct registrations.
  return originalProvider(source) === originalProvider(destination);
};

// Imports keep their original registrations across builds.
export const createProviderMatches = (
  moduleProviders: ReadonlySet<object> = new Set(),
  references = new Map<unknown, unknown>(),
) => ({
  previous: new Map<object, object>(),
  requested: new Set<object>(),
  moduleProviders,
  references,
});

export default (
  prototype: unknown,
  source: unknown,
  { previous, requested, moduleProviders, references } = createProviderMatches(),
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
    if (!areEqualProviderDefs(snapshot, current, references)) {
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
