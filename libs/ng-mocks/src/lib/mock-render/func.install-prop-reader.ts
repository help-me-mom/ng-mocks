import coreDefineProperty from '../common/core.define-property';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperMockService from '../mock-service/helper.mock-service';

const createProperty = (
  key: keyof any,
  reader: Record<keyof any, any>,
  source: Record<keyof any, any>,
  valueKeys: Array<keyof any>,
) => {
  // Keep the callback cache private to this binding, including symbol keys.
  let original: unknown;
  let clone: unknown;
  const get = () => {
    const value = source[key];
    if (typeof value === 'function' && valueKeys.indexOf(key) === -1) {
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
  coreDefineProperty(get, '__ngMocksProxy', true);
  coreDefineProperty(set, '__ngMocksProxy', true);

  return { get, set };
};

const extractAllKeys = (instance: object) => {
  const properties: Array<string | symbol> = [];
  const methods = helperMockService.extractMethodsFromPrototype(Object.getPrototypeOf(instance), properties);

  return [...properties, ...methods, ...Object.keys(instance)].filter((key): key is string => typeof key === 'string');
};

const extractOwnKeys = (instance: object) =>
  new Set<keyof any>([...Object.getOwnPropertyNames(instance), ...Object.getOwnPropertySymbols(instance)]);

export default (
  reader: Record<keyof any, any>,
  source: Record<keyof any, any> | undefined,
  extra: Array<keyof any>,
  force: boolean | string[] = false,
  valueKeys: string[] = [],
): void => {
  if (!source) {
    return;
  }
  coreDefineProperty(reader, '__ngMocks__source', source);
  const exists = extractOwnKeys(reader);
  if (Array.isArray(force)) {
    // Supplied params replace the wrapper's input defaults, but not its internal fields.
    for (const key of force) {
      exists.delete(key);
    }
  }
  const fields = [...extractAllKeys(source), ...extra];
  for (const key of fields) {
    if (force !== true && exists.has(key)) {
      continue;
    }
    helperDefinePropertyDescriptor(reader, key, createProperty(key, reader, source, valueKeys));
    exists.add(key);
  }
};
