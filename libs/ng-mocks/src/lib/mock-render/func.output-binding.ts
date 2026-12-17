import { isReference } from '../common/core.helpers';

import { getBindingReader, getReadBinding, getWriteBinding } from './func.binding';
import { getBindingOwner, inheritedData, outputValues } from './func.binding-values';

type OutputBinding = ReturnType<typeof getReadBinding>;

export const resetOutputValue = (source: object, key: keyof any): void => {
  outputValues.get(source)?.delete(key);
};

const createOutputState = (source: object, key: keyof any, writing: boolean) => {
  let values = outputValues.get(source);
  if (!values) {
    values = new Map();
    outputValues.set(source, values);
  }
  const state = { events: new WeakMap<object, boolean>(), writing };
  values.set(key, state);
  return state;
};

// A field belongs to its current owner, even after a child deletes its own field.
// An inherited getter can instead read the last event stored by an intermediate receiver.
const getOutputOwner = (source: object, key: keyof any, value: object): object => {
  let owner = source;
  let getter: PropertyDescriptor['get'];
  let receiver: object | undefined;
  for (let current = source; current; current = Object.getPrototypeOf(current)) {
    const descriptor = Object.getOwnPropertyDescriptor(current, key);
    if (descriptor) {
      // Schedulers can retain the same getter on several intermediate prototypes.
      if (getter && getter !== descriptor.get) {
        break;
      }
      if (!descriptor.get) {
        return current;
      }
      getter = descriptor.get;
      owner = current;
    }
    if (!receiver && outputValues.get(current)?.get(key)?.events.has(value)) {
      receiver = current;
    }
  }
  return receiver ?? owner;
};

// A custom setter can ignore the assignment and retain the previous event.
export const clearOutputValue = (source: object, key: keyof any, value: unknown): void => {
  const state = outputValues.get(source)?.get(key);
  if (!isReference(value) || state?.writing) {
    return;
  }
  if (state) {
    state.events.set(value, false);
  } else if (getOutputOwner(source, key, value) !== source) {
    // A child setter can reject this handler and still return a different inherited event.
    createOutputState(source, key, false).events.set(value, false);
  }
};

export const isOutputValue = (binding: OutputBinding, value: object): boolean => {
  const { instance, key, read } = binding;
  const owner = read ? (inheritedData.get(read) ?? read) : getOutputOwner(instance, key, value);
  return !!outputValues.get(owner)?.get(key)?.events.get(value);
};

const assignOutput = (
  binding: OutputBinding,
  previous: object | undefined,
  event: unknown,
  write: () => void,
): void => {
  if (!previous && !isReference(event)) {
    write();
    return;
  }

  const { instance, key } = binding;
  const source = getBindingOwner(binding);
  // A setter can ignore the event or emit again before or after it stores the value.
  let state = outputValues.get(source)?.get(key);
  const nested = !!state?.writing;
  if (!state?.writing) {
    state = createOutputState(source, key, true);
    if (previous) {
      state.events.set(previous, true);
    }
  }
  if (isReference(event)) {
    state.events.set(event, true);
  }
  try {
    write();
  } finally {
    state.writing = nested;
    // A copied reader's storage key can name an unrelated field on this instance.
    if (!nested && previous && source === instance) {
      const property = Object.getOwnPropertyDescriptor(instance, key);
      if (property && 'value' in property && property.value !== previous) {
        state.events.delete(previous);
      }
    }
  }
};

export default <T extends object>(instance: T) =>
  (key: keyof T, event: T[keyof T]): void => {
    // A copied getter can read a different parameter from the public output name.
    const target = getBindingReader(instance, key);
    const value: unknown = target ? target.source[target.key] : instance[key];
    const binding = getReadBinding(target?.source ?? instance, target?.key ?? key);
    const previous = isReference(value) && isOutputValue(binding, value) ? value : undefined;
    if (!previous && isReference(value)) {
      let handler: unknown = value;
      if (typeof value === 'object') {
        const observer = value as { emit?: unknown; next?: unknown };
        const emit = observer.emit;
        handler = typeof emit === 'function' ? emit : observer.next;
      }
      if (typeof handler === 'function') {
        // Keep an explicit child handler independent of its parent's last event.
        const owner = getBindingOwner(binding);
        const state = outputValues.get(owner)?.get(binding.key);
        if (state) {
          state.events = new WeakMap([[value, false]]);
        } else {
          clearOutputValue(owner, binding.key, value);
        }
        // The callback can have its own property named call.
        return Function.prototype.call.call(handler, typeof value === 'function' ? binding.instance : value, event);
      }
    }

    assignOutput(getWriteBinding(instance, key) ?? binding, previous, event, () => {
      instance[key] = event;
    });
  };
