import { isReference } from '../common/core.helpers';

import { getAccessorOwner, getBindingReader, getReadBinding, getWriteBinding } from './func.binding';
import { getBindingOwner, inheritedData, outputValues } from './func.binding-values';

type OutputBinding = ReturnType<typeof getReadBinding>;

export const resetOutputValue = (source: object, key: keyof any): void => {
  outputValues.get(source)?.delete(key);
};

// A custom setter can ignore the assignment and retain the previous event.
export const clearOutputValue = (source: object, key: keyof any, value: unknown): void => {
  const state = outputValues.get(source)?.get(key);
  if (state && !state.writing && isReference(value)) {
    state.events.delete(value);
  }
};

export const isOutputValue = (binding: OutputBinding, value: object): boolean => {
  const { instance, key, read } = binding;
  // Ordinary data can still belong to a prototype. User getters run on the receiver.
  const owner = read ? inheritedData.get(read) : getAccessorOwner(instance, key);
  const inherited = owner && owner !== instance && Object.getOwnPropertyDescriptor(owner, key)!.value === value;
  return !!outputValues
    .get(inherited ? owner : getBindingOwner(binding))
    ?.get(key)
    ?.events.has(value);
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
  let values = outputValues.get(source);
  if (!values) {
    values = new Map();
    outputValues.set(source, values);
  }
  // A setter can ignore the event or emit again before or after it stores the value.
  let state = values.get(key);
  const nested = !!state?.writing;
  if (!state?.writing) {
    state = { events: new WeakMap(), writing: true };
    if (previous) {
      state.events.set(previous, true);
    }
    values.set(key, state);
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
        // The callback can have its own property named call.
        resetOutputValue(getBindingOwner(binding), binding.key);
        return Function.prototype.call.call(handler, typeof value === 'function' ? binding.instance : value, event);
      }
    }

    assignOutput(getWriteBinding(instance, key) ?? binding, previous, event, () => {
      instance[key] = event;
    });
  };
