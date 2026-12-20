import { getInputSignalNode, getNativePrototype, ownKeys, readField } from './core.helpers';
import { collectTeardowns, isOpenSubscription } from './ng-mocks-form-subscriptions';

const cleanupValues = (value: Map<unknown, unknown> | Set<unknown>) => {
  try {
    return value instanceof Set ? Set.prototype.values.call(value) : Map.prototype.values.call(value);
  } catch {
    // A proxy around an unrelated collection cannot receive native collection methods.
    return [];
  }
};

export const listenerField = (owner: object, key: string | symbol) => {
  const field = readField(owner, key);
  const node = getInputSignalNode(field);
  return node ? readField(node, 'value') : field;
};

// Native callbacks and renderer disposers can be grouped together. Read
// one level of plain records or collections without invoking application getters.
export const listenerFields = (owner: object) => {
  const fields: unknown[] = [];
  for (const key of ownKeys(owner)) {
    const value = listenerField(owner, key);
    fields.push(value);
    if (!value || value === owner || typeof value !== 'object') {
      continue;
    }
    const prototype = Object.getPrototypeOf(value);
    if (Array.isArray(value) || !prototype || prototype === Object.prototype) {
      for (const nested of ownKeys(value)) {
        fields.push(readField(value, nested));
      }
    } else if (value instanceof Set || value instanceof Map) {
      for (const nested of cleanupValues(value)) {
        fields.push(nested);
      }
    } else if (isOpenSubscription(value)) {
      collectTeardowns(value, fields);
    }
  }
  return fields;
};

export const ownsSignal = (field: unknown, signal: unknown) => {
  if (!signal || !field || typeof field !== 'object') {
    return false;
  }
  if (field === signal) {
    return true;
  }
  const prototype = getNativePrototype(field, 'AbortController');
  if (!prototype) {
    return false;
  }
  try {
    // Node's AbortController getter rejects a controller created by the DOM.
    return Object.getOwnPropertyDescriptor(prototype, 'signal')!.get!.call(field) === signal;
  } catch {
    // MockService retains the prototype without constructing a native controller.
    return readField(field, 'signal') === signal;
  }
};
