import { isEnvironmentProviders } from '../common/core.helpers';
import coreReflectProvidedIn from '../common/core.reflect.provided-in';
import { NG_MOCKS_GUARDS, NG_MOCKS_RESOLVERS } from '../common/core.tokens';
import { AnyDeclaration } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgInjectionToken } from '../common/func.is-ng-injection-token';
import { getMultiMock, isMultiProvider, ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';

import { excludeInterceptors, getRecipeOverride } from './helper.resolve-provider';
import collectRoutes, { collectNavigation, RouteContext, RouteFields, sections } from './helper.route-fields';
import { getRemappedValues, trackDependencyList, trackRemappedValue, visitProperties } from './helper.track-values';
import mockProvider from './mock-provider';

interface CacheEntry {
  containers: object[];
  mock: object;
  original: object;
  recipe?: ModuleEntry;
  forwarded?: Map<object, object>;
  parents: Set<CacheEntry>;
  updated: boolean;
}

// Record references before filtering so a later build can restore an excluded declaration.
const trackReference = (value: unknown) => {
  if (typeof value === 'function' || typeof value === 'string' || isNgInjectionToken(value)) {
    ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(value);
  }

  return value;
};

// String tokens in guards and resolvers can have the same text as ordinary route data.
const isExcludedReference = (value: unknown) =>
  typeof value !== 'string' && ngMocksUniverse.isExcludedDef(trackReference(value));

const isExcludedRouteToken = (value: AnyDeclaration<unknown>, group: unknown) => {
  if (
    (typeof value === 'string' && ngMocksUniverse.isExcludedDef(trackReference(value))) ||
    (!ngMocksUniverse.isProvidedDef(value) && ngMocksUniverse.isExcludedDef(group))
  ) {
    return true;
  }
  if (!isNgDef(value) && coreReflectProvidedIn(value) !== 'root') {
    ngMocksUniverse.touches.add(value);
  }
  return false;
};

const omit = {};

const copyValues = <T>(
  source: object,
  target: object,
  transform: (item: T, key: string | symbol) => unknown,
  fields?: RouteFields,
) => {
  let removed = 0;
  const copy = (key: string | symbol, descriptor: PropertyDescriptor) => {
    const index =
      Array.isArray(source) && typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) && Number(key) < source.length;
    if (fields?.has(key)) {
      descriptor = { value: fields.get(key), enumerable: true, configurable: descriptor.configurable };
    }
    if ('value' in descriptor) {
      descriptor.value = transform(descriptor.value, key);
      if (descriptor.value === omit) {
        if (index) {
          removed += 1;
        }
        return;
      }
      // Provisional references may need to be restored after walking the full graph.
      descriptor.writable = true;
    }
    Object.defineProperty(target, index ? Number(key) - removed : key, descriptor);
  };
  visitProperties(source, copy);
  if (fields?.has('children') && !Object.prototype.propertyIsEnumerable.call(source, 'children')) {
    copy('children', { configurable: true });
  }
  if (Array.isArray(source) && Array.isArray(target)) {
    target.length = source.length - removed;
  }
};

const filterSection = (entry: CacheEntry, key: string) => {
  const section = Object.getOwnPropertyDescriptor(entry.mock, key)?.value;
  const resolve = key === 'resolve';
  if (resolve ? !section || typeof section !== 'object' : !Array.isArray(section)) {
    return;
  }

  let changed = false;
  const filtered = resolve ? {} : [];
  copyValues<AnyDeclaration<unknown>>(section, filtered, token => {
    if (isExcludedRouteToken(token, resolve ? NG_MOCKS_RESOLVERS : NG_MOCKS_GUARDS)) {
      changed = true;
      return omit;
    }
    return token;
  });
  if (changed) {
    entry.updated = true;
    (entry.mock as Record<string, object>)[key] = filtered;
    entry.containers.push(filtered);
  }
};

interface RemapContext {
  active: Map<object, object>;
  cache: Map<object, object>;
  entries: Map<object, CacheEntry>;
  routes?: RouteContext;
  navigation?: RouteContext['fields'];
  shared: Map<object, object>;
  valueScope?: RemapContext;
}

// Only replace provider slots. The same token can also be the route's resolver.
const routeProvider = (provider: unknown, lists: Set<object>, context: RemapContext) => {
  if (Array.isArray(provider) || isEnvironmentProviders(provider)) {
    lists.add(Array.isArray(provider) ? provider : provider.ɵproviders);
    return replaceWithMocks(provider, context);
  }
  const entry = resolveModuleEntry(provider);
  const { token } = entry;
  if (ngMocksUniverse.isExcludedDef(trackReference(token)) || excludeInterceptors(entry)) {
    return omit;
  }
  // A local registration does not supply the root injector's mock.
  if (coreReflectProvidedIn(token) !== 'root') {
    ngMocksUniverse.touches.add(token);
  }
  // Services registered only in route data have no module provider to override.
  const override =
    getRecipeOverride(entry) ??
    (ngMocksUniverse.getResolution(token) === 'mock' ? mockProvider(entry.value) : undefined);
  if (override) {
    return entry.value !== token && isMultiProvider(entry) ? getMultiMock(entry, override) : override;
  }
  // An alias or a factory must keep its original DI keys, even after a local exclusion.
  const { value } = entry;
  if (typeof value !== 'object' || !('useValue' in value)) {
    return provider;
  }
  trackRemappedValue(value, ['provide', 'multi', 'useValue']);
  return context.cache.get(value) ?? handleItem(value, context, { entry, useValue: value.useValue });
};

const isTitle = (key: string | symbol, item: unknown): item is AnyDeclaration<unknown> =>
  key === 'title' && typeof item === 'function';

const handleItem = (
  value: object,
  context: RemapContext,
  recipe?: { entry: ModuleEntry; useValue: unknown },
): object => {
  const mock = Array.isArray(value) ? [] : {};
  const entry: CacheEntry = { containers: [mock], mock, original: value, parents: new Set(), updated: false };
  context.cache.set(value, mock);
  context.active.set(value, mock);
  context.entries.set(mock, entry);

  const { routes } = context;
  const route = routes ? routes.routes.has(value) : collectNavigation(value, context);

  const transform = (item: unknown, key: string | symbol) => {
    // Only the route itself has a title resolver. Data can contain its own menu tree.
    if (
      (isExcludedReference(item) && !recipe) ||
      (isTitle(key, item) && routes?.routes.has(value) && isExcludedRouteToken(item, NG_MOCKS_RESOLVERS))
    ) {
      entry.updated = true;
      return omit;
    }
    const providers = key === 'providers' && Array.isArray(item) && routes?.routes.has(value);
    // Keep provider lists separate. Their values can share the route's children and data.
    let scope = recipe ? context.valueScope! : context;
    if (key === 'resolve' && item && typeof item === 'object' && context.navigation?.has(item)) {
      // Parent data may have cached this map before the route selected its resolver getters.
      scope = { ...context, cache: new Map(), shared: new Map() };
    }
    if (providers) {
      // Excluded and overridden recipes bypass ordinary value traversal.
      trackDependencyList(item, getRemappedValues());
      scope = {
        ...context,
        cache: new Map(),
        routes: { routes: new Set(), providers: new Set([item]) },
        valueScope: context,
      };
    }
    const processed = routes?.providers?.has(value)
      ? routeProvider(item, routes.providers, context)
      : replaceWithMocks(item, scope);
    const child = context.entries.get(processed);
    if (child) {
      child.parents.add(entry);
      // A repeated multi provider has one record. Restore each wrapper only if the recipe stays unchanged.
      if (child.recipe && typeof item === 'function') {
        const slot = {};
        child.forwarded ??= new Map();
        child.forwarded.set(slot, item);
        return slot;
      }
    } else if (!Object.is(processed, item)) {
      entry.updated = true;
    }
    return processed;
  };

  if (recipe) {
    entry.recipe = recipe.entry;
    Object.assign(mock, { provide: recipe.entry.token, useValue: transform(recipe.useValue, 'useValue') });
  } else {
    copyValues(value, mock, transform, (routes?.fields ?? context.navigation)?.get(value));
  }

  // In a router registration only the routes have guards and resolvers.
  // Other providers can supply their own route lists without a ROUTES token.
  if (route) {
    for (let index = 0; index < sections.length; index += 1) {
      filterSection(entry, sections[index]);
    }
  }

  context.active.delete(value);
  return mock;
};

const replaceWithMocks = (value: any, context: RemapContext): any => {
  if (ngMocksUniverse.getResolution(value) === 'replace') {
    return ngMocksUniverse.getBuildDeclaration(value);
  }
  // Retained imports can select a different class from the current cache.
  const resolver = ngMocksUniverse.config.get('mockNgDefResolver');
  const selected = typeof value === 'function' && resolver?.get(value);
  if (selected) {
    const choices = ngMocksUniverse.config.get('ngMocksGutsDependencies');
    if (choices) {
      choices.valueReferences ??= new Set();
      choices.valueReferences.add(value);
    }
    return selected;
  }
  const declaration = typeof value === 'function' && resolver?.resolveDeclaration?.(value);
  if (declaration) {
    return declaration;
  }
  if (ngMocksUniverse.cacheDeclarations.has(value)) {
    return ngMocksUniverse.cacheDeclarations.get(value);
  }
  if (typeof value !== 'object' || !value || isNgDef(value, 't')) {
    return value;
  }
  return (
    context.shared.get(value) ?? context.cache.get(value) ?? context.active.get(value) ?? handleItem(value, context)
  );
};

const remapValue = (value: unknown, shared: Map<object, object>, routes?: RouteContext) => {
  const entries = new Map<object, CacheEntry>();
  const result = replaceWithMocks(trackReference(value), {
    active: new Map(),
    cache: new Map(),
    entries,
    routes,
    shared,
  });
  const updated: CacheEntry[] = [];
  for (const entry of entries.values()) {
    if (entry.updated) {
      updated.push(entry);
    }
  }

  // A provisional clone is not a change: unchanged cycles must retain their original identities.
  for (let index = 0; index < updated.length; index += 1) {
    for (const parent of updated[index].parents) {
      if (!parent.updated) {
        parent.updated = true;
        updated.push(parent);
      }
    }
  }

  const replacements = new Map<unknown, unknown>();
  for (const entry of entries.values()) {
    const { original } = entry;
    trackRemappedValue(original);
    if (entry.updated) {
      if (entry.recipe) {
        // Angular must read the registration on its owner. A clone lacks the provider's private fields.
        if (isMultiProvider(entry.recipe)) {
          Object.assign(entry.mock, { multi: true });
        }
      } else {
        Object.setPrototypeOf(entry.mock, Object.getPrototypeOf(original));
      }
      shared.set(original, entry.mock);
    } else {
      replacements.set(entry.mock, original);
    }
    if (entry.forwarded) {
      for (const [slot, reference] of entry.forwarded) {
        replacements.set(slot, entry.updated ? entry.mock : reference);
      }
    }
  }

  // Restore references to unchanged children without reading accessors.
  for (let index = 0; index < updated.length; index += 1) {
    const containers = updated[index].containers;
    for (let position = 0; position < containers.length; position += 1) {
      const container = containers[position];
      visitProperties(container, (key, descriptor) => {
        if (replacements.has(descriptor.value)) {
          Object.defineProperty(container, key, { value: replacements.get(descriptor.value) });
        }
      });
      // A caller can edit a remapped value without changing the source or its recipe.
      trackRemappedValue(container);
    }
  }

  return replacements.has(result) ? replacements.get(result) : result;
};

// Only entries in this registration are routes. Another registration can use them as menu data.
const replaceWithMocksWrapper = (value: any, values = new Map<object, object>(), routes?: 'ROUTES' | 'unknown') =>
  routes ? remapValue(value, new Map(), collectRoutes(value, routes === 'unknown')) : remapValue(value, values);

export default (() => replaceWithMocksWrapper)();
