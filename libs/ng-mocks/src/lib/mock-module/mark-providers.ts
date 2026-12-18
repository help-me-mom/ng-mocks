import { flatten } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import funcGetType from '../common/func.get-type';
import { ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getProviderSource, providerKeys, recipeKeys } from '../common/func.resolve-provider';
import ngMocksUniverse from '../common/ng-mocks-universe';
import markExported from '../mock/mark-exported';
import { trackValue } from '../mock-service/helper.replace-with-mocks';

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

export type ProviderRecipes = Map<unknown, object[]>;

// Ivy uses the token's factory for a constructor provider. A node groups recipes by owner,
// so retain the resolved class here. Read explicit dependencies only if this recipe wins.
const getProviderRecipe = (provider: object, token: unknown): object => {
  if (typeof token !== 'function' || !('ɵfac' in token)) {
    return provider;
  }
  for (const key of recipeKeys) {
    if (key in provider) {
      return provider;
    }
  }
  return {
    useClass: token,
    get deps() {
      return 'deps' in provider ? provider.deps : undefined;
    },
  };
};

// A later single provider replaces the constructor and dependencies of the previous recipe.
export const markProviderRecipe = (
  provider: unknown,
  token: unknown,
  recipes: ProviderRecipes,
  selection?: ModuleEntry,
): void => {
  if (provider && typeof provider === 'object' && 'provide' in provider) {
    const multi = selection?.multi ?? ('multi' in provider && provider.multi);
    const previous = multi ? recipes.get(token) : undefined;
    const entries = previous ?? [];
    const recipe = getProviderRecipe(provider, token);
    // An implicit constructor has a separate recipe for dependency discovery.
    if (selection && ('useClass' in recipe || 'useFactory' in recipe || 'deps' in recipe)) {
      selection.registration = recipe;
    }
    entries.push(recipe);
    recipes.set(token, entries);
  } else {
    recipes.delete(token);
  }
};

// Node providers are independent of module registrations and of the other visibility scope.
export const markNodeProviders = (owner: unknown, ...lists: Array<unknown[] | undefined>): void => {
  const entries: object[] = [];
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

// Angular can construct a class that uses inject() without @Injectable.
export const markServiceProvider = (provider: unknown, token: unknown): void => {
  if (
    typeof provider === 'function' ||
    (provider && typeof provider === 'object' && !('useValue' in provider) && !('useExisting' in provider))
  ) {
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
