import { flatten } from '../../common/core.helpers';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import { getProviderSource, originalProvider, recipeKeys, snapshotRecipe } from '../../common/func.resolve-provider';

// A forward reference can return another token on the next build, including inside injection flags.
const copyDependency = (input: unknown): unknown => {
  const dep = funcExtractForwardRef(input);
  return Array.isArray(dep) ? dep.map(copyDependency) : dep;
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
  snapshot.provide = funcExtractForwardRef(snapshot.provide);
  if ('useClass' in snapshot) {
    snapshot.useClass = funcExtractForwardRef(snapshot.useClass);
  }
  if ('useExisting' in snapshot) {
    snapshot.useExisting = funcExtractForwardRef(snapshot.useExisting);
  }
  if ('deps' in snapshot && Array.isArray(snapshot.deps)) {
    snapshot.deps = snapshot.deps.map(copyDependency);
  }
  return snapshot as T;
};

const areEqualDependencies = (source: unknown, input: unknown): boolean => {
  const destination = funcExtractForwardRef(input);
  if (source === destination) {
    return true;
  }
  if (!Array.isArray(source) || !Array.isArray(destination) || source.length !== destination.length) {
    return false;
  }

  for (let index = 0; index < source.length; index += 1) {
    if (!areEqualDependencies(source[index], destination[index])) {
      return false;
    }
  }

  return true;
};

// A factory can read its receiver's own fields or prototype. Only plain Angular
// factory recipes can share the same function across different receivers.
const factoryKeys = ['provide', 'multi', 'deps', 'useFactory'];
const isPlainFactory = (recipe: object): boolean => {
  for (const key of Object.getOwnPropertyNames(recipe)) {
    if (factoryKeys.indexOf(key) === -1) {
      return false;
    }
  }
  return Object.getPrototypeOf(recipe) === Object.prototype && Object.getOwnPropertySymbols(recipe).length === 0;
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
  if (
    sourceDef.provide !== funcExtractForwardRef(destinationDef.provide) ||
    sourceDef.multi !== destinationDef.multi ||
    !areEqualDependencies(sourceDef.deps, destinationDef.deps)
  ) {
    return false;
  }
  for (const key of recipeKeys) {
    if (key in sourceDef || key in destinationDef) {
      if (key === 'useFactory') {
        const first = originalProvider(source);
        const second = originalProvider(destination);
        if (first !== second && (!isPlainFactory(first) || !isPlainFactory(second))) {
          return false;
        }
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
