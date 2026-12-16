import { isReference } from '../common/core.helpers';
import { getGlobalState } from '../common/ng-mocks-universe';

import { getBindingSource, getReadBinding } from './func.binding';

interface OutputValues {
  events: WeakMap<object, true>;
  writing: boolean;
}
type OutputBinding = ReturnType<typeof getReadBinding>;

const outputValues = getGlobalState('render:outputs', () => new WeakMap<object, Map<keyof any, OutputValues>>());

// Copies of a scheduled data property share its storage, but callbacks still run on their own params.
const getOutputOwner = (binding: OutputBinding) => ('read' in binding && binding.read) || binding.instance;

export const moveOutputValue = (source: object, key: keyof any, read: () => unknown): void => {
  const values = outputValues.get(source);
  const state = values?.get(key);
  if (state) {
    outputValues.set(read, new Map([[key, state]]));
    values!.delete(key);
  }
};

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

export const isOutputValue = (binding: OutputBinding, value: object): boolean =>
  !!outputValues.get(getOutputOwner(binding))?.get(binding.key)?.events.has(value);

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
  const source = getOutputOwner(binding);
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
    // A data property exposes the committed value without a second call to a user getter.
    if (!nested && previous) {
      const property = Object.getOwnPropertyDescriptor(instance, key);
      if (property && 'value' in property && property.value !== previous) {
        state.events.delete(previous);
      }
    }
  }
};

export default <T extends object>(instance: T) =>
  (key: keyof T, event: T[keyof T]): void => {
    const params = getBindingSource(instance, key);
    const source = params ?? instance;
    const value: unknown = params ? params[key] : instance[key];
    const binding = getReadBinding(source, key);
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
        resetOutputValue(getOutputOwner(binding), binding.key);
        return Function.prototype.call.call(handler, typeof value === 'function' ? binding.instance : value, event);
      }
    }

    assignOutput(binding, previous, event, () => {
      instance[key] = event;
    });
  };
