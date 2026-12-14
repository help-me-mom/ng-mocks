import { flatten, getDependencyFlag } from '../../common/core.helpers';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import getFunctionSource from '../../common/func.get-function-source';
import { getProviderSource, originalProvider, recipeKeys, snapshotRecipe } from '../../common/func.resolve-provider';
import { getGlobalState } from '../../common/ng-mocks-universe';

import areEqualMaps from './are-equal-maps';
import equalVariables from './equal-variables';

// Compare the token Angular will inject without invoking a token getter on a cached recipe.
const resolveDependency = (input: unknown) =>
  funcExtractForwardRef(
    input && typeof input === 'object' && getDependencyFlag(input) === 'Inject' ? readData(input, 'token') : input,
  );

// A forward reference can return another token on the next build, including inside injection flags.
const copyDependency = (input: unknown, resolve = true): unknown => {
  const dep = resolve ? resolveDependency(input) : input;
  return Array.isArray(dep) ? dep.map(entry => copyDependency(entry, resolve)) : dep;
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
    fields.set(key, key === 'deps' ? copyDependency(descriptor.value, false) : descriptor.value);
  }
  return { fields, extra, prototype: Object.getPrototypeOf(recipe) };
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

// An accessor or a missing field must never match an explicit undefined.
const noData = {};
const readData = (source: object, key: string | number): unknown => {
  const field = Object.getOwnPropertyDescriptor(source, key);
  return field && 'value' in field ? field.value : noData;
};

const areEqualDependencies = (source: unknown, input: unknown, resolve = true): boolean => {
  const destination = resolve ? resolveDependency(input) : input;
  if (source === destination) {
    return source !== noData;
  }
  if (!Array.isArray(source) || !Array.isArray(destination) || source.length !== destination.length) {
    return false;
  }

  for (let index = 0; index < source.length; index += 1) {
    const dependency = resolve ? destination[index] : readData(destination, index);
    if (!areEqualDependencies(source[index], dependency, resolve)) {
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
      const matches =
        key === 'deps' ? areEqualDependencies(snapshot[key], field, false) : Object.is(field, snapshot[key]);
      if (!(key in snapshot) || !matches) {
        return false;
      }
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
  // Resolving a forwarded token creates a new wrapper even for the same recipe.
  const original = getProviderSource(source);
  if (original) {
    const first = originalProvider(original);
    const next = originalProvider(destination);
    if (first !== next) {
      return (
        recipeKeys.some(key => key in sourceDef) &&
        (!('useFactory' in sourceDef) || isArrowFactory(sourceDef.useFactory)) &&
        matchesDataRecipe(first, sourceDef) &&
        matchesDataRecipe(next, sourceDef)
      );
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
    if (!areEqualProviderDefs(snapshot, current)) {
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
