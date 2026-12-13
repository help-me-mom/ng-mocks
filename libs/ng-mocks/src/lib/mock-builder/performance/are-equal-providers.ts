import { flatten } from '../../common/core.helpers';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';

const recipeKeys = ['useValue', 'useClass', 'useFactory', 'useExisting'];
const providerSources = new WeakMap<object, object>();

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
  const snapshot = { ...provider };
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
  providerSources.set(snapshot, provider);

  return snapshot;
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
      // A function supplied as a value or factory is data, even if it is a forward reference.
      const current =
        key === 'useClass' || key === 'useExisting' ? funcExtractForwardRef(destinationDef[key]) : destinationDef[key];
      return key in sourceDef && key in destinationDef && Object.is(sourceDef[key], current);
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
