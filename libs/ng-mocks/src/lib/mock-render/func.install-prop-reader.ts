import coreDefineProperty from '../common/core.define-property';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperMockService from '../mock-service/helper.mock-service';

const createPropertyGet = (
  key: keyof any & string,
  reader: Record<keyof any, any>,
  source: Record<keyof any, any>,
  valueKeys: string[],
) => {
  const handler = () => {
    const value = source[key];
    if (typeof value === 'function' && valueKeys.indexOf(key) === -1) {
      if (reader[`__ngMocks_${key}__origin`] !== value) {
        const clone = helperMockService.createClone(value, reader, source);
        coreDefineProperty(reader, `__ngMocks_${key}`, clone);
        coreDefineProperty(reader, `__ngMocks_${key}__origin`, value);
      }

      return reader[`__ngMocks_${key}`];
    }

    return value;
  };
  coreDefineProperty(handler, '__ngMocksProxy', true);

  return handler;
};

const createPropertySet = (key: keyof any & string, reader: Record<keyof any, any>, source: Record<keyof any, any>) => {
  const handler = (newValue: any) => {
    if (reader[`__ngMocks_${key}`]) {
      reader[`__ngMocks_${key}`] = undefined;
    }
    if (reader[`__ngMocks_${key}__origin`]) {
      reader[`__ngMocks_${key}__origin`] = undefined;
    }
    // Use the current setter so every fixture sharing params receives its notification.
    source[key] = newValue;
  };
  coreDefineProperty(handler, '__ngMocksProxy', true);

  return handler;
};

const extractAllKeys = (instance: object) => {
  const properties: Array<string | symbol> = [];
  const methods = helperMockService.extractMethodsFromPrototype(Object.getPrototypeOf(instance), properties);

  return [...properties, ...methods, ...Object.keys(instance)].filter((key): key is string => typeof key === 'string');
};

const extractOwnKeys = (instance: object) => new Set(Object.getOwnPropertyNames(instance));

export default (
  reader: Record<keyof any, any>,
  source: Record<keyof any, any> | undefined,
  extra: string[],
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
    helperDefinePropertyDescriptor(reader, key, {
      get: createPropertyGet(key, reader, source, valueKeys),
      set: createPropertySet(key, reader, source),
    });
    exists.add(key);
  }
};
