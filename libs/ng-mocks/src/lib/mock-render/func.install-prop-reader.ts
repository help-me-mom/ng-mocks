import coreDefineProperty from '../common/core.define-property';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperMockService from '../mock-service/helper.mock-service';

import { bindingSources, clearOutputValue, getBindingSource, isOutputValue } from './func.output-binding';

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
    if (typeof value === 'function' && !isValue && !isOutputValue(source, key, value)) {
      if (original !== value) {
        clone = helperMockService.createClone(value, reader, source);
        original = value;
      }

      return clone;
    }

    return value;
  };
  const set = (newValue: unknown) => {
    clearOutputValue(source, key, newValue);
    original = undefined;
    clone = undefined;
    // Use the current setter so every fixture sharing params receives its notification.
    source[key] = newValue;
  };
  bindingSources.set(get, source);
  coreDefineProperty(set, '__ngMocksProxy', true);

  return { get, set };
};

export const installInputMirror = (instance: object, field: string, input: string): void => {
  // Keep public bindings and wrapper internals when a field has the same name.
  if (!Object.getOwnPropertyDescriptor(instance, field)) {
    helperDefinePropertyDescriptor(instance, field, createProperty(input, instance, instance, [input]));
  }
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
    // A supplied parameter can also replace a signal mirror pointing back to this wrapper.
    const mirror = Array.isArray(force) && getBindingSource(reader, key) === reader;
    if ((!extra && typeof key === 'symbol') || (force !== true && exists.has(key) && !mirror)) {
      continue;
    }
    helperDefinePropertyDescriptor(reader, key, createProperty(key, reader, source, valueKeys));
  }
};
