import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperMockService from '../mock-service/helper.mock-service';

import { getBindingKey, getBindingSource, getReadBinding, markBinding } from './func.binding';
import { clearOutputValue, isOutputValue } from './func.output-binding';

const createProperty = (
  key: string | symbol,
  reader: Record<keyof any, any>,
  source: Record<keyof any, any>,
  valueKeys: Array<keyof any>,
) => {
  // Keep the callback cache private to this binding, including symbol keys.
  let callback: { original: unknown; receiver: object; clone: unknown } | undefined;
  const isValue = valueKeys.indexOf(key) !== -1;
  const get = () => {
    const value = source[key];
    if (typeof value === 'function' && !isValue) {
      const binding = getReadBinding(source, key);
      if (isOutputValue(binding, value)) {
        return value;
      }
      if (!callback || callback.original !== value || callback.receiver !== binding.instance) {
        callback = {
          original: value,
          receiver: binding.instance,
          clone: helperMockService.createClone(value, reader, binding.instance),
        };
      }

      return callback.clone;
    }

    return value;
  };
  const set = (newValue: unknown) => {
    clearOutputValue(source, key, newValue);
    callback = undefined;
    // Use the current setter so every fixture sharing params receives its notification.
    source[key] = newValue;
  };
  return markBinding({ get, set }, { source, key });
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

  const keys = new Set([...Object.keys(instance), ...symbols, ...properties, ...methods]);
  for (const key of extra) {
    keys.add(getBindingKey(key));
  }
  return [...keys];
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
