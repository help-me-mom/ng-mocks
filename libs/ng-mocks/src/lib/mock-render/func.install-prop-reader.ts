import coreDefineProperty from '../common/core.define-property';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperMockService from '../mock-service/helper.mock-service';

// Callable inputs keep their identity. A matching output still needs the params as its receiver.
const valueSources = new WeakMap<() => unknown, object>();

export const getOutputReceiver = (reader: object, key: keyof any) => {
  const get = Object.getOwnPropertyDescriptor(reader, key)?.get;

  return (get && valueSources.get(get)) ?? reader;
};

const createProperty = (
  key: keyof any,
  reader: Record<keyof any, any>,
  source: Record<keyof any, any>,
  valueKeys: Array<keyof any>,
) => {
  // Keep the callback cache private to this binding, including symbol keys.
  let original: unknown;
  let clone: unknown;
  const isValue = valueKeys.indexOf(key) !== -1;
  const get = () => {
    const value = source[key];
    if (typeof value === 'function' && !isValue) {
      if (original !== value) {
        clone = helperMockService.createClone(value, reader, source);
        original = value;
      }

      return clone;
    }

    return value;
  };
  const set = (newValue: unknown) => {
    original = undefined;
    clone = undefined;
    // Use the current setter so every fixture sharing params receives its notification.
    source[key] = newValue;
  };
  if (isValue) {
    valueSources.set(get, source);
  }
  coreDefineProperty(set, '__ngMocksProxy', true);

  return { get, set };
};

// Inferred template bindings and the wrapper proxy must see the same members.
export const extractParamKeys = (instance: object, extra: Array<keyof any> = []) => {
  const properties: Array<string | symbol> = [];
  const methods = helperMockService.extractMethodsFromPrototype(Object.getPrototypeOf(instance), properties);
  const symbols = Object.getOwnPropertySymbols(instance).filter(key =>
    Object.prototype.propertyIsEnumerable.call(instance, key),
  );

  return [...new Set([...Object.keys(instance), ...symbols, ...properties, ...methods, ...extra])];
};

const extractOwnKeys = (instance: object) =>
  new Set<keyof any>([...Object.getOwnPropertyNames(instance), ...Object.getOwnPropertySymbols(instance)]);

export default (
  reader: Record<keyof any, any>,
  source: Record<keyof any, any> | undefined,
  extra?: Array<keyof any>,
  force: boolean | string[] = false,
  valueKeys: string[] = [],
): void => {
  if (!source) {
    return;
  }
  const exists = extractOwnKeys(reader);
  if (Array.isArray(force)) {
    // Supplied params replace the wrapper's input defaults, but not its internal fields.
    for (const key of force) {
      exists.delete(key);
    }
  }
  // A rendered declaration only mirrors string fields. Params and injected services can also use symbols.
  for (const key of extractParamKeys(source, extra)) {
    if ((!extra && typeof key === 'symbol') || (force !== true && exists.has(key))) {
      continue;
    }
    helperDefinePropertyDescriptor(reader, key, createProperty(key, reader, source, valueKeys));
  }
};
