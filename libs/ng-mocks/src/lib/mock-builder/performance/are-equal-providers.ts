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
      // An inherited factory method can read state from its provider instance.
      if (key === 'useFactory') {
        const first = originalProvider(source);
        const second = originalProvider(destination);
        if (
          first !== second &&
          (!Object.prototype.hasOwnProperty.call(first, key) || !Object.prototype.hasOwnProperty.call(second, key))
        ) {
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

export default (prototype: unknown, source: unknown): boolean => {
  if (Array.isArray(prototype) !== Array.isArray(source)) {
    return false;
  }

  const [prototypeDefs, thisDefs] = [flatten(prototype), flatten(source)];
  if (prototypeDefs.length !== thisDefs.length) {
    return false;
  }

  const previous = new Map<object, number>();
  const requested = new Map<object, number>();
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
    // Equal multi factories can share an instance only at the same registration positions.
    if (original && 'multi' in original && original.multi) {
      if (previous.get(original) !== requested.get(current)) {
        return false;
      }
      previous.set(original, index);
      requested.set(current, index);
    }
  }

  return true;
};
