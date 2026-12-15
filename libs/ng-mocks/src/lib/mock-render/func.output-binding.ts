import coreDefineProperty from '../common/core.define-property';
import { getGlobalState } from '../common/ng-mocks-universe';

interface OutputValues {
  events: WeakMap<object, true>;
  writing: boolean;
}

// Fixtures from different package entries can share a wrapper, its parameters or both.
export const bindingSources = getGlobalState(
  'render:sources',
  () => new WeakMap<() => unknown, Record<keyof any, unknown>>(),
);
const outputValues = getGlobalState('render:outputs', () => new WeakMap<object, Map<keyof any, OutputValues>>());

type Binding = { get: () => unknown; set: (value: unknown) => void };

// An explicit stub of either accessor breaks the generated pair.
export const markBinding = (binding: Binding): Binding => {
  coreDefineProperty(binding.set, '__ngMocksProxy', binding.get);
  return binding;
};

export const isBinding = (descriptor?: PropertyDescriptor): descriptor is Binding =>
  !!descriptor?.get &&
  !!descriptor.set &&
  Object.getOwnPropertyDescriptor(descriptor.set, '__ngMocksProxy')?.value === descriptor.get;

export const getBindingSource = (instance: object, key: keyof any) => {
  const get = Object.getOwnPropertyDescriptor(instance, key)?.get;

  return get && bindingSources.get(get);
};

const isReference = (value: unknown): value is object =>
  !!value && (typeof value === 'object' || typeof value === 'function');

// A custom setter can ignore the assignment and retain the previous event.
export const clearOutputValue = (source: object, key: keyof any, value: unknown): void => {
  const state = outputValues.get(source)?.get(key);
  if (state && !state.writing && isReference(value)) {
    state.events.delete(value);
  }
};

export const isOutputValue = (source: object, key: keyof any, value: object): boolean =>
  !!outputValues.get(source)?.get(key)?.events.has(value);

const assignOutput = (
  source: object,
  key: keyof any,
  previous: object | undefined,
  event: unknown,
  write: () => void,
): void => {
  if (!previous && !isReference(event)) {
    write();
    return;
  }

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
      const property = Object.getOwnPropertyDescriptor(source, key);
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
    const previous = isReference(value) && isOutputValue(source, key, value) ? value : undefined;
    if (!previous && isReference(value)) {
      let handler: unknown = value;
      if (typeof value === 'object') {
        const observer = value as { emit?: unknown; next?: unknown };
        const emit = observer.emit;
        handler = typeof emit === 'function' ? emit : observer.next;
      }
      if (typeof handler === 'function') {
        // The callback can have its own property named call.
        outputValues.get(source)?.delete(key);
        return Function.prototype.call.call(handler, typeof value === 'function' ? source : value, event);
      }
    }

    assignOutput(source, key, previous, event, () => {
      instance[key] = event;
    });
  };
