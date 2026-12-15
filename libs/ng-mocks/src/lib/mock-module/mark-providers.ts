import { flatten } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import funcGetType from '../common/func.get-type';
import { getProviderSource, providerKeys } from '../common/func.resolve-provider';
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

// A later single provider replaces the constructor and dependencies of the previous recipe.
export const markProviderRecipe = (provider: unknown, token: unknown, recipes: ProviderRecipes): void => {
  if (provider && typeof provider === 'object' && 'provide' in provider) {
    const previous = 'multi' in provider && provider.multi ? recipes.get(token) : undefined;
    const entries = previous ?? [];
    entries.push(provider);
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
    for (const provider of flatten(list ?? [])) {
      const token = funcGetType(provider);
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
    const instance = funcGetType(provider);
    ngMocksUniverse.config.get('ngMocksModuleEntries')?.set(provider, { value: provider, token: instance });
    markExported(instance);
    ngMocksUniverse.config.get('ngMocksNodeProviders')?.delete(instance);
    // Only registrations in the module injector can share a multi instance with TestBed.
    if (typeof provider === 'object' && 'multi' in provider) {
      ngMocksUniverse.config.get('ngMocksModuleProviders')?.add(provider);
    }
    if (ngMocksUniverse.flags.has('skipMock')) {
      markServiceProvider(provider, instance);
    }
  }
};
