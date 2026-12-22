import { readField } from '../common/core.helpers';

import { trackRemappedValue, trackValue, visitProperties } from './helper.track-values';

export type RouteFields = Map<string | symbol, unknown>;

export interface RouteContext {
  routes: Set<object>;
  providers?: Set<object>;
  fields?: Map<object, RouteFields>;
}

const guardSections = ['canActivate', 'canActivateChild', 'canDeactivate', 'canMatch', 'canLoad'];
export const sections = [...guardSections, 'resolve'];
const navigationFields = new Set<string | symbol>([...sections, 'children', 'component']);
const routeFields = new Set<string | symbol>([...navigationFields, 'providers', 'title']);
const targets = ['component', 'loadComponent', 'redirectTo', 'loadChildren'];
const partialTargets = [...targets, ...sections];

// Inspect route keys without calling a localized path or matcher getter.
// A file system path or a pathless settings object is not a route.
const isRoute = (value: object, partial: boolean, known?: Map<object, boolean>): boolean => {
  const path = Object.getOwnPropertyDescriptor(value, 'path');
  const matcher = Object.getOwnPropertyDescriptor(value, 'matcher');
  const relative = typeof path?.value === 'string' && path.value[0] !== '/';
  if (!relative && typeof matcher?.value !== 'function' && !path?.get && !matcher?.get) {
    return false;
  }
  // A path and a title can describe a menu link. Partial routes can specify only guards or resolvers.
  for (const key of partial ? partialTargets : targets) {
    if (key in value) {
      return true;
    }
  }
  // A componentless route can group other routes. A menu can group plain links.
  // Inspect static children only. Let Angular resolve accessors and empty groups.
  if (!('children' in value)) {
    return false;
  }
  const children = readField(value, 'children');
  if (!Array.isArray(children) || children.length === 0) {
    return true;
  }
  known ??= new Map();
  for (let index = 0; index < children.length; index += 1) {
    const child = readField(children, index);
    if (!child || typeof child !== 'object') {
      return true;
    }
    if (!known.has(child)) {
      known.set(child, false);
      known.set(child, isRoute(child, partial, known));
    }
    if (known.get(child)) {
      return true;
    }
  }
  return false;
};

// Only Angular's registration fields participate in remapping. Leave application getters lazy.
const collectFields = (
  source: { children?: object[] },
  fields: Map<object, RouteFields>,
  keys?: Set<string | symbol>,
) => {
  const values: RouteFields = new Map();
  visitProperties(source, (key, descriptor) => {
    if (descriptor.get && (!keys || keys.has(key))) {
      values.set(key, descriptor.get.call(source));
    }
  });
  // Angular reads children before spreading a route. It can be a getter on a class.
  if (keys === routeFields && 'children' in source && !Object.prototype.propertyIsEnumerable.call(source, 'children')) {
    values.set('children', source.children);
  }
  if (values.size > 0) {
    fields.set(source, values);
    const selected = [];
    for (const key of values.keys()) {
      selected.push(key);
    }
    trackValue(source, selected);
    trackRemappedValue(source, selected);
  }
  return values;
};

const collectRoute = (value: object, fields: Map<object, RouteFields>, keys: Set<string | symbol>) => {
  const selected = collectFields(value, fields, keys);
  const resolve = selected.get('resolve') ?? readField(value, 'resolve');
  if (resolve && typeof resolve === 'object' && !fields.has(resolve)) {
    collectFields(resolve, fields);
  }
  return selected;
};

// A page can appear on its own or in a menu before its list is registered.
export const collectNavigation = (value: object, context: { navigation?: Map<object, RouteFields> }): boolean => {
  if ('path' in value || 'matcher' in value) {
    if (!isRoute(value, true)) {
      return false;
    }
    collectRoute(value, (context.navigation ??= new Map()), navigationFields);
    return true;
  }
  // Partial configurations can combine guards and resolvers. Keep their accessors lazy.
  if ('resolve' in value) {
    for (const key of guardSections) {
      if (key in value) {
        return true;
      }
    }
  }
  return false;
};

// A route can also appear in navigation data. Identify the routes before
// copying shared values so their property order cannot change the result.
export default (list: object[], unnamed: boolean): RouteContext => {
  const routes = new Set<object>();
  const lists = new Set<object>([list]);
  const known = new Map<object, boolean>();
  const fields = new Map<object, RouteFields>();
  for (const entries of lists) {
    visitProperties(entries, (_, { value }) => {
      if (
        !value ||
        typeof value !== 'object' ||
        routes.has(value) ||
        !(known.get(value) ?? isRoute(value, !unnamed, known))
      ) {
        return;
      }
      routes.add(value);
      const selected = collectRoute(value, fields, routeFields);
      const children = selected.get('children') ?? readField(value, 'children');
      if (Array.isArray(children)) {
        lists.add(children);
      }
    });
  }
  return { routes, fields };
};
