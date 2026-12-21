import { getDependencyFlag, isEnvironmentProviders, ownKeys } from '../common/core.helpers';
import ngMocksUniverse from '../common/ng-mocks-universe';
import areEqualMaps from '../mock-builder/performance/are-equal-maps';
import equalVariables from '../mock-builder/performance/equal-variables';

import checkIsObjectPrototype from './check.is-object-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';

// Only enumerable data properties are dependency candidates. Accessors belong to the value itself.
export const visitProperties = (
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

const getValueDescriptors = (source: object, fields: Array<string | symbol>, all: boolean) => {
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
  fields: Array<string | symbol> = [],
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

// A factory receiver or a mocked instance can inherit a method that changes
// after setup. Compare descriptors without calling inherited accessors.
export const trackPrototype = (prototype: object, values?: TrackedValues) => {
  while (values && prototype && !checkIsObjectPrototype(prototype)) {
    trackValue(prototype, [], values, true);
    prototype = Object.getPrototypeOf(prototype);
  }
};

// Direct mocks own separate dependency snapshots. MockBuilder tracks the whole build.
export const getRemappedValues = (): TrackedValues | undefined => {
  const choices = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  if (choices) {
    choices.remappedValues ??= new Map();
  }
  return choices?.remappedValues;
};

export const trackRemappedValue = (source: object, fields?: Array<string | symbol>): void => {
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
