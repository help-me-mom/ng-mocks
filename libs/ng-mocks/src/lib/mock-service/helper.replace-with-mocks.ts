import { getDependencyFlag, isEnvironmentProviders, ownKeys, readField } from '../common/core.helpers';
import coreReflectProvidedIn from '../common/core.reflect.provided-in';
import { NG_MOCKS_GUARDS, NG_MOCKS_RESOLVERS } from '../common/core.tokens';
import { AnyDeclaration } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgInjectionToken } from '../common/func.is-ng-injection-token';
import { isMultiProvider, resolveModuleEntry } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';
import areEqualMaps from '../mock-builder/performance/are-equal-maps';
import equalVariables from '../mock-builder/performance/equal-variables';

import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { excludeInterceptors, getRecipeOverride } from './helper.resolve-provider';
import mockProvider from './mock-provider';

interface CacheEntry {
  containers: object[];
  mock: object;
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

// Only enumerable data properties are dependency candidates. Accessors belong to the value itself.
const visitProperties = (
  source: object,
  visit: (key: string | symbol, descriptor: PropertyDescriptor) => void,
  all = false,
) => {
  const keys = all ? ownKeys(source) : [...Object.keys(source), ...Object.getOwnPropertySymbols(source)];
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (descriptor && (all || descriptor.enumerable)) {
      visit(key, descriptor);
    }
  }
};

export const isForwardReference = (value: unknown) => typeof value === 'function' && '__forward_ref__' in value;

const getValueDescriptors = (source: object, fields: string[], all: boolean) => {
  const properties = new Map<string | symbol, PropertyDescriptor>();
  // MockService also copies non-enumerable properties and methods on callables.
  visitProperties(source, (key, descriptor) => properties.set(key, descriptor), all);
  // Angular also reads inherited or hidden recipe and module wrapper fields.
  let dynamic = false;
  for (let index = 0; index < fields.length; index += 1) {
    const key = fields[index];
    if (key in source) {
      const descriptor = properties.get(key) ?? helperExtractPropertyDescriptor(source, key);
      // A proxy can expose a field without a descriptor. Neither it nor a getter supplies a stable snapshot.
      if (!descriptor || descriptor.get) {
        dynamic = true;
      } else {
        properties.set(key, descriptor);
      }
    }
  }
  if (Array.isArray(source)) {
    properties.set('length', { value: source.length });
  }
  return { properties, prototype: Object.getPrototypeOf(source), fields, dynamic, all };
};

export type TrackedValues = Map<object, ReturnType<typeof getValueDescriptors>>;

// Kept values can change in place without changing their provider recipe.
export const hasChangedValues = (values: TrackedValues): boolean => {
  for (const [source, snapshot] of values) {
    const current = getValueDescriptors(source, snapshot.fields, snapshot.all);
    if (
      snapshot.dynamic ||
      current.dynamic ||
      snapshot.prototype !== current.prototype ||
      !areEqualMaps(snapshot.properties, current.properties, equalVariables)
    ) {
      return true;
    }
  }
  return false;
};

export const trackValue = (
  source: object,
  fields: string[] = [],
  values: TrackedValues | undefined = ngMocksUniverse.config.get('ngMocksRemappedValues'),
  all = false,
) => {
  if (!values) {
    return undefined;
  }
  // A recipe can also appear in ordinary data. Preserve its additional tracked fields.
  const previous = values.get(source);
  const hasNewFields = previous && fields.some(key => previous.fields.indexOf(key) === -1);
  if (previous && !hasNewFields && (!all || previous.all)) {
    return previous;
  }
  const snapshot = getValueDescriptors(
    source,
    previous ? [...new Set([...previous.fields, ...fields])] : fields,
    all || !!previous?.all,
  );
  values.set(source, snapshot);
  return snapshot;
};

// Direct mocks own separate dependency snapshots. MockBuilder tracks the whole build.
const getRemappedValues = (): TrackedValues | undefined => {
  const choices = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  if (choices) {
    choices.remappedValues ??= new Map();
  }
  return choices?.remappedValues;
};

export const trackRemappedValue = (source: object, fields?: string[]): void => {
  trackValue(source, fields, getRemappedValues());
};

const hostBindings = ['inputs', 'outputs'];
const hostFields = ['directive', ...hostBindings];

// These references select the module, mock class or alias. Leave excluded providers lazy.
const getDependencyFields = (entry: object): string[] => {
  if ('provide' in entry) {
    return ['provide', 'multi', 'useClass', 'useExisting', 'deps'];
  }
  if (getDependencyFlag(entry) === 'Inject') {
    return ['token'];
  }
  return 'directive' in entry && !('ngModule' in entry) ? hostFields : ['ngModule'];
};

// A dependency can change inside a nested array without changing the outer list.
export const trackDependencyList = (list: unknown[], tracked?: TrackedValues, owner?: unknown): void => {
  const snapshot = trackValue(list, [], tracked);
  if (!snapshot) {
    return;
  }
  for (let index = 0; index < list.length; index += 1) {
    const field = snapshot.properties.get(String(index));
    if (!field || field.get || isForwardReference(field.value)) {
      snapshot.dynamic = true;
      continue;
    }
    let entry: unknown = field.value;
    if (isEnvironmentProviders(entry)) {
      const wrapper = trackValue(entry, ['ɵproviders'], tracked)!;
      entry = wrapper.properties.get('ɵproviders')?.value;
    }
    if (Array.isArray(entry)) {
      trackDependencyList(entry, tracked, owner);
    } else if (entry && typeof entry === 'object') {
      const fields = getDependencyFields(entry);
      const recipe = trackValue(entry, fields, tracked)!;
      for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex += 1) {
        const key = fields[fieldIndex];
        const reference = recipe.properties.get(key)?.value;
        if (!isForwardReference(reference)) {
          continue;
        }
        if (owner && key === 'useExisting') {
          ngMocksUniverse.config.get('mockNgDefResolver').nodeAliases.push([owner, reference]);
        } else {
          snapshot.dynamic = true;
          break;
        }
      }
      // The generated owner copies these lists, so an in-place edit changes its bindings.
      for (const key of fields === hostFields ? ['deps', ...hostBindings] : ['deps']) {
        const values = recipe.properties.get(key)?.value;
        if (Array.isArray(values)) {
          trackDependencyList(values, tracked);
        }
      }
    }
  }
};

const omit = {};

const copyValues = <T>(source: object, target: object, transform: (item: T, key: string | symbol) => unknown) => {
  let removed = 0;
  visitProperties(source, (key, descriptor) => {
    const index =
      Array.isArray(source) && typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) && Number(key) < source.length;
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
  });
  if (Array.isArray(source) && Array.isArray(target)) {
    target.length = source.length - removed;
  }
};

const sections = ['canActivate', 'canActivateChild', 'canDeactivate', 'canMatch', 'canLoad', 'resolve'];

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

// A route can also appear in navigation data. Identify the routes before
// copying shared values so their property order cannot change the result.
const collectRoutes = (list: object[]) => {
  const routes = new Set<object>();
  const providers = new Set<object>();
  const lists = new Set([list]);
  for (const entries of lists) {
    visitProperties(entries, (_, { value }) => {
      routes.add(value);
      const local = value && readField(value, 'providers');
      if (Array.isArray(local)) {
        // Excluded and overridden recipes bypass ordinary value traversal.
        // Track the list before filtering, including nested forward references.
        trackDependencyList(local, getRemappedValues());
        providers.add(local);
      }
      const children = value && readField(value, 'children');
      if (Array.isArray(children)) {
        lists.add(children);
      }
    });
  }
  return { routes, providers };
};

// Only replace provider slots. The same token can also be the route's resolver.
const routeProvider = (provider: unknown, lists: Set<object>) => {
  if (Array.isArray(provider) || isEnvironmentProviders(provider)) {
    lists.add(Array.isArray(provider) ? provider : provider.ɵproviders);
    return undefined;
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
  return override && entry.value !== token && isMultiProvider(entry) ? { ...override, multi: true } : override;
};

const isTitle = (key: string | symbol, item: unknown): item is AnyDeclaration<unknown> =>
  key === 'title' && typeof item === 'function';

const handleItem = (
  cache: Map<object, CacheEntry>,
  value: object,
  shared: Map<object, object>,
  routes?: ReturnType<typeof collectRoutes>,
): object => {
  const mock = Array.isArray(value) ? [] : {};
  const entry: CacheEntry = { containers: [mock], mock, parents: new Set(), updated: false };
  cache.set(value, entry);

  copyValues(value, mock, (item, key) => {
    if (routes?.providers.has(value)) {
      const replacement = routeProvider(item, routes.providers);
      if (replacement) {
        entry.updated = true;
        return replacement;
      }
      // Excluding a local registration can expose a parent provider.
      // Its aliases and factory dependencies must still request that token.
      if (item && typeof item === 'object' && 'provide' in item && !('useValue' in item)) {
        return item;
      }
    }
    // Only the route itself has a title resolver. Data can contain its own menu tree.
    if (
      isExcludedReference(item) ||
      (isTitle(key, item) && routes?.routes.has(value) && isExcludedRouteToken(item, NG_MOCKS_RESOLVERS))
    ) {
      entry.updated = true;
      return omit;
    }
    const processed = replaceWithMocks(item, cache, shared, routes);
    const child = typeof item === 'object' && item && cache.get(item);
    if (child) {
      child.parents.add(entry);
    } else if (!Object.is(processed, item)) {
      entry.updated = true;
    }
    return processed;
  });

  // In a router registration only the routes have guards and resolvers.
  // Other providers can supply their own route lists without a ROUTES token.
  if (routes ? routes.routes.has(value) : !Array.isArray(value)) {
    for (let index = 0; index < sections.length; index += 1) {
      filterSection(entry, sections[index]);
    }
  }

  return mock;
};

const replaceWithMocks = (
  value: any,
  cache: Map<object, CacheEntry>,
  shared: Map<object, object>,
  routes?: ReturnType<typeof collectRoutes>,
): any => {
  if (ngMocksUniverse.getResolution(value) === 'replace') {
    return ngMocksUniverse.getBuildDeclaration(value);
  }
  // Retained imports can select a different class from the current cache.
  const resolver = ngMocksUniverse.config.get('mockNgDefResolver');
  const selected = typeof value === 'function' && resolver?.get(value);
  if (selected) {
    return selected;
  }
  if (ngMocksUniverse.cacheDeclarations.has(value)) {
    return ngMocksUniverse.cacheDeclarations.get(value);
  }
  // Kept modules can reference a declaration before the module that declares it.
  if (typeof value === 'function') {
    return resolver?.resolveDeclaration?.(value) ?? value;
  }
  if (typeof value !== 'object' || !value || isNgDef(value, 't')) {
    return value;
  }
  return shared.get(value) ?? cache.get(value)?.mock ?? handleItem(cache, value, shared, routes);
};

interface SharedValues extends Map<object, object> {
  routes?: Map<object, object>;
}

const replaceWithMocksWrapper = (value: any, values: SharedValues = new Map(), routes = false) => {
  // Navigation providers can register the same pages. Title resolver exclusion
  // applies only to the router's copy, regardless of provider order.
  const shared = routes ? (values.routes ??= new Map()) : values;
  const cache = new Map<object, CacheEntry>();
  const result = replaceWithMocks(trackReference(value), cache, shared, routes ? collectRoutes(value) : undefined);
  const updated: CacheEntry[] = [];
  for (const entry of cache.values()) {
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
  for (const [original, entry] of cache) {
    trackRemappedValue(original);
    if (entry.updated) {
      Object.setPrototypeOf(entry.mock, Object.getPrototypeOf(original));
      shared.set(original, entry.mock);
    } else {
      replacements.set(entry.mock, original);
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
  cache.clear();

  return replacements.has(result) ? replacements.get(result) : result;
};

export default (() => replaceWithMocksWrapper)();
