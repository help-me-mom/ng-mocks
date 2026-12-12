import { flatten } from '../../common/core.helpers';

const recipeKeys = ['useValue', 'useClass', 'useFactory', 'useExisting'];
const constructorSources = new WeakMap<object, object>();

// Snapshot the recipe and injection flags only. Values and factories retain their identity.
const copyDependencies = (deps: unknown[]): unknown[] => deps.map(dep => (Array.isArray(dep) ? [...dep] : dep));

export const snapshotProvider = <T>(provider: T): T => {
  if (Array.isArray(provider)) {
    return provider.map(snapshotProvider) as T;
  }
  if (!provider || typeof provider !== 'object' || !('provide' in provider)) {
    return provider;
  }
  const snapshot = { ...provider };
  if ('deps' in snapshot && Array.isArray(snapshot.deps)) {
    snapshot.deps = copyDependencies(snapshot.deps);
  }
  // Two constructor providers with the same token are distinct registrations.
  const hasRecipe = recipeKeys.some(key => key in provider);
  if (!hasRecipe) {
    constructorSources.set(snapshot, provider);
  }

  return snapshot;
};

const areEqualDependencies = (source: unknown, destination: unknown): boolean => {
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
    sourceDef.provide !== destinationDef.provide ||
    sourceDef.multi !== destinationDef.multi ||
    !areEqualDependencies(sourceDef.deps, destinationDef.deps)
  ) {
    return false;
  }
  for (const key of recipeKeys) {
    if (key in sourceDef || key in destinationDef) {
      return key in sourceDef && key in destinationDef && sourceDef[key] === destinationDef[key];
    }
  }

  return constructorSources.get(source) === destination || constructorSources.get(destination) === source;
};

export default (prototype: unknown, source: unknown): boolean => {
  if (Array.isArray(prototype) !== Array.isArray(source)) {
    return false;
  }

  const [prototypeDefs, thisDefs] = [flatten(prototype), flatten(source)];
  if (prototypeDefs.length !== thisDefs.length) {
    return false;
  }

  for (let index = 0; index < prototypeDefs.length; index += 1) {
    if (!areEqualProviderDefs(prototypeDefs[index], thisDefs[index])) {
      return false;
    }
  }

  return true;
};
