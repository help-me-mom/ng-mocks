import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperMockService from '../mock-service/helper.mock-service';

import {
  getBindingKey,
  getBindingSource,
  getReadBinding,
  markBinding,
  wrapperFields,
  wrapperValueKeys,
} from './func.binding';
import { clearOutputValue, isOutputValue } from './func.output-binding';

const createProperty = (
  key: string | symbol,
  reader: Record<keyof any, any>,
  source: Record<keyof any, any>,
  valueKeys: Array<keyof any>,
) => {
  // A copied getter needs a stable callback for each wrapper that reads it.
  let callbacks: WeakMap<object, { original: unknown; receiver: object; clone: unknown }> | undefined;
  const isValue = valueKeys.indexOf(key) !== -1;
  const get = function (this: object, name = key) {
    const value = source[key];
    if (typeof value === 'function') {
      const wrapper = this ?? reader;
      // Copies on a plain object retain the original binding policy.
      const keys = wrapper === reader && name === key ? undefined : wrapperValueKeys.get(wrapper);
      if (keys ? keys.indexOf(name) !== -1 : isValue) {
        return value;
      }
      const binding = getReadBinding(source, key);
      if (isOutputValue(binding, value)) {
        return value;
      }
      callbacks ??= new WeakMap();
      // Copying a proxy can replace the binding and invalidate this cache.
      const cache = callbacks;
      const callback = cache.get(wrapper);
      if (callback && callback.original === value && callback.receiver === binding.instance) {
        return callback.clone;
      }
      const clone = helperMockService.createClone(value, wrapper, binding.instance);
      cache.set(wrapper, { original: value, receiver: binding.instance, clone });
      return clone;
    }

    return value;
  };
  const set = (newValue: unknown) => {
    clearOutputValue(source, key, newValue);
    callbacks = undefined;
    // Use the current setter so every fixture sharing params receives its notification.
    source[key] = newValue;
  };
  return markBinding({ get, set }, { source, key, get });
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
  const methods = helperMockService.extractMethodsFromPrototype(
    Object.getPrototypeOf(instance),
    properties,
    wrapperFields,
  );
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
  const internal = wrapperFields.get(reader)!;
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
    // An injected service can replace a wrapper field with a public binding.
    internal.delete(key);
    helperDefinePropertyDescriptor(reader, key, createProperty(key, reader, source, valueKeys));
  }
};
