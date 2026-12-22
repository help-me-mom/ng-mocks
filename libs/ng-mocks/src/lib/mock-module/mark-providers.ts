import { flatten } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import funcGetType from '../common/func.get-type';
import {
  isServiceProvider,
  ModuleEntry,
  ProviderRegistration,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import { getProviderConstructor, getProviderSource, providerKeys } from '../common/func.resolve-provider';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import markExported from '../mock/mark-exported';
import { trackValue } from '../mock-service/helper.track-values';

// A dependency can be resolved without being imported. Keep dropped multi tokens with the resolved list.
export const omittedMultiProviders = getGlobalState(
  'module:omittedMulti',
  () => new WeakMap<object, ReadonlySet<unknown>>(),
);

export const touchModuleToken = (token: AnyDeclaration<unknown>): void => {
  ngMocksUniverse.touches.add(token);
  ngMocksUniverse.config.get('ngMocksNodeProviders').delete(token);
};

export const touchProvider = (provider: object) => {
  // A caller can edit a resolved copy returned by build() without changing the supplied recipe.
  if (getProviderSource(provider)) {
    // Existing fields are enumerable delegates. Watch for hidden fields added after the build.
    trackValue(
      provider,
      providerKeys.filter(key => !(key in provider)),
    );
  }
  const token = funcGetType(provider);
  touchModuleToken(token);
  return token;
};

export type ProviderRecipes = Map<unknown, ProviderRegistration[]>;

// A later single provider replaces the constructor and dependencies of the previous recipe.
export const markProviderRecipe = (
  provider: unknown,
  token: unknown,
  recipes: ProviderRecipes,
  selection?: ModuleEntry,
  multi = selection?.multi,
): ProviderRegistration | undefined => {
  if (provider && typeof provider === 'object' && 'provide' in provider) {
    multi ??= !!('multi' in provider && provider.multi);
    const previous = multi ? recipes.get(token) : undefined;
    const entries = previous ?? [];
    // Node registrations are grouped by owner. Keep the resolved constructor until the winning strategy is known.
    const recipe = { provider, fallback: getProviderConstructor(token) };
    if (selection && !('useValue' in provider)) {
      selection.registration = recipe;
    }
    entries.push(recipe);
    recipes.set(token, entries);
    return recipe;
  }
  recipes.delete(token);
  return undefined;
};

// Node providers are independent of module registrations and of the other visibility scope.
export const markNodeProviders = (owner: unknown, ...lists: Array<unknown[] | undefined>): void => {
  const entries: ProviderRegistration[] = [];
  for (const list of lists) {
    const recipes: ProviderRecipes = new Map();
    for (const entry of flatten(list ?? [])) {
      const { token, value: provider } = resolveModuleEntry(entry, false);
      // The module can supply a value for the class while this node constructs it.
      const recipe = typeof provider === 'function' ? { provide: token, useClass: token } : provider;
      markProviderRecipe(recipe, token, recipes);
    }
    for (const group of recipes.values()) {
      entries.push(...group);
    }
  }
  ngMocksUniverse.config.get('ngMocksNodeRecipes').set(owner, entries);
};

export const markServiceProvider = (provider: unknown, token: unknown): void => {
  if (isServiceProvider(provider)) {
    ngMocksUniverse.config.get('ngMocksModuleServices')?.add(token);
  }
};

export default (providers?: any[]): void => {
  for (const provider of flatten(providers ?? [])) {
    const { token: instance } = resolveModuleEntry(provider);
    markExported(instance);
    ngMocksUniverse.config.get('ngMocksNodeProviders')?.delete(instance);
    if (ngMocksUniverse.flags.has('skipMock')) {
      markServiceProvider(provider, instance);
    }
  }
};
