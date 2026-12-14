import { flatten } from '../../common/core.helpers';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import { getProviderSource, originalProvider, recipeKeys, snapshotRecipe } from '../../common/func.resolve-provider';

import areEqualMaps from './are-equal-maps';
import equalVariables from './equal-variables';

// A forward reference can return another token on the next build, including inside injection flags.
const copyDependency = (input: unknown, resolve = true): unknown => {
  const dep = resolve ? funcExtractForwardRef(input) : input;
  return Array.isArray(dep) ? dep.map(entry => copyDependency(entry, resolve)) : dep;
};

// Angular can invoke the factory as a method. Only plain recipes with data
// properties can share a result across different receivers.
const factoryKeys = ['provide', 'multi', 'deps', 'useFactory'];
const factoryReceivers = new WeakMap<object, ReturnType<typeof getFactoryFields>>();

const getFactoryFields = (recipe: object) => {
  const fields = new Map<string, unknown>();
  const extra = new Map<string | symbol, PropertyDescriptor | undefined>();
  if (Object.getPrototypeOf(recipe) !== Object.prototype) {
    fields.set('receiver', recipe);
  }
  for (const key of [...Object.getOwnPropertyNames(recipe), ...Object.getOwnPropertySymbols(recipe)]) {
    const descriptor = Object.getOwnPropertyDescriptor(recipe, key);
    if (typeof key === 'symbol' || factoryKeys.indexOf(key) === -1 || !descriptor || !('value' in descriptor)) {
      fields.set('receiver', recipe);
      // The same receiver can change between builds. Compare its own fields without invoking getters.
      extra.set(key, descriptor);
      continue;
    }
    fields.set(key, key === 'deps' ? copyDependency(descriptor.value, false) : descriptor.value);
  }
  return { fields, extra };
};

export const snapshotProvider = <T>(input: T): T => {
  const provider: T = funcExtractForwardRef(input);
  if (Array.isArray(provider)) {
    return provider.map(snapshotProvider) as T;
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
  snapshot.provide = funcExtractForwardRef(snapshot.provide);
  if ('useClass' in snapshot) {
    snapshot.useClass = funcExtractForwardRef(snapshot.useClass);
  }
  if ('useExisting' in snapshot) {
    snapshot.useExisting = funcExtractForwardRef(snapshot.useExisting);
  }
  if ('deps' in snapshot && Array.isArray(snapshot.deps)) {
    snapshot.deps = copyDependency(snapshot.deps);
  }
  return snapshot as T;
};

const areEqualDependencies = (source: unknown, input: unknown, resolve = true): boolean => {
  const destination = resolve ? funcExtractForwardRef(input) : input;
  if (source === destination) {
    return true;
  }
  if (!Array.isArray(source) || !Array.isArray(destination) || source.length !== destination.length) {
    return false;
  }

  for (let index = 0; index < source.length; index += 1) {
    if (!areEqualDependencies(source[index], destination[index], resolve)) {
      return false;
    }
  }

  return true;
};

const areEqualProviderDefs = (source: unknown, destination: unknown): boolean => {
  if (source === destination) {
    return true;
  }
  if (!source || !destination || typeof source !== 'object' || typeof destination !== 'object') {
    return false;
  }

  const sourceDef = source as Record<string, unknown>;
  const destinationDef = destination as Record<string, unknown>;
  let fields: Map<string, unknown> | undefined;
  if ('useFactory' in sourceDef) {
    const previous = factoryReceivers.get(source) ?? getFactoryFields(originalProvider(source));
    const current = getFactoryFields(originalProvider(destination));
    fields = current.fields;
    if (
      !areEqualMaps(previous.extra, current.extra, equalVariables) ||
      !areEqualMaps(previous.fields, fields, (a, b) => areEqualDependencies(a, b, false))
    ) {
      return false;
    }
  }
  if (
    sourceDef.provide !== funcExtractForwardRef(destinationDef.provide) ||
    sourceDef.multi !== destinationDef.multi ||
    !areEqualDependencies(sourceDef.deps, fields?.has('deps') ? fields.get('deps') : destinationDef.deps)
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
        key === 'useClass' || key === 'useExisting' ? funcExtractForwardRef(destinationDef[key]) : destinationDef[key];
      return key in sourceDef && key in destinationDef && Object.is(sourceDef[key], current);
    }
  }

  // Two constructor providers with the same token are distinct registrations.
  return originalProvider(source) === originalProvider(destination);
};

// Imports keep their original registrations across builds.
export const createProviderMatches = (moduleProviders: ReadonlySet<object> = new Set()) => ({
  previous: new Map<object, object>(),
  requested: new Set<object>(),
  moduleProviders,
});

export default (
  prototype: unknown,
  source: unknown,
  { previous, requested, moduleProviders } = createProviderMatches(),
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
    const current = funcExtractForwardRef(thisDefs[index]);
    // The module retains the original recipe. Another caller can still request its earlier value.
    const original = typeof snapshot === 'object' && snapshot && getProviderSource(snapshot);
    if (
      !areEqualProviderDefs(snapshot, current) ||
      (original && current !== original && !areEqualProviderDefs(snapshot, original))
    ) {
      return false;
    }
    // Each repeated multi recipe must match the same object across all provider lists.
    if (original && 'multi' in original && original.multi) {
      const first = originalProvider(original);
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
