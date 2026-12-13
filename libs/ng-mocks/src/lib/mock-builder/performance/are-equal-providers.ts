import { flatten } from '../../common/core.helpers';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';

const recipeKeys = ['useValue', 'useClass', 'useFactory', 'useExisting'];
const providerSources = new WeakMap<object, object>();

// Snapshot the recipe and injection flags only. Values and factories retain their identity.
const copyDependencies = (deps: unknown[]): unknown[] => deps.map(dep => (Array.isArray(dep) ? [...dep] : dep));

export const snapshotProvider = <T>(input: T): T => {
  const provider: T = funcExtractForwardRef(input);
  if (Array.isArray(provider)) {
    return provider.map(snapshotProvider) as T;
  }
  if (!provider || typeof provider !== 'object' || !('provide' in provider)) {
    return provider;
  }
  const snapshot = { ...provider };
  snapshot.provide = funcExtractForwardRef(snapshot.provide);
  if ('deps' in snapshot && Array.isArray(snapshot.deps)) {
    snapshot.deps = copyDependencies(snapshot.deps);
  }
  providerSources.set(snapshot, provider);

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
    sourceDef.provide !== funcExtractForwardRef(destinationDef.provide) ||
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

  // Two constructor providers with the same token are distinct registrations.
  return providerSources.get(source) === destination;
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
    const snapshot = prototypeDefs[index];
    const current = funcExtractForwardRef(thisDefs[index]);
    // The module retains the original recipe. Another caller can still request its earlier value.
    const original = snapshot && typeof snapshot === 'object' && providerSources.get(snapshot);
    if (
      !areEqualProviderDefs(snapshot, current) ||
      (original && current !== original && !areEqualProviderDefs(snapshot, original))
    ) {
      return false;
    }
  }

  return true;
};
