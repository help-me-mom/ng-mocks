import { getGlobalState } from '../common/ng-mocks-universe';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

// Stubs can copy public bindings between fixtures or onto a plain object.
export const wrapperFields = getGlobalState('render:fields', () => new WeakMap<object, Set<string | symbol>>());

type Binding = { get: () => unknown; set: (value: unknown) => void };
type BindingSource = { source: Record<keyof any, unknown>; key: string | symbol };
type BindingTarget = BindingSource | (() => unknown);

// Fixtures from different package entries can share a wrapper, its parameters or both.
const bindings = getGlobalState(
  'render:bindings',
  () => new WeakMap<Binding[keyof Binding], Binding & { target?: BindingTarget }>(),
);

export const markBinding = (binding: Binding, target?: BindingTarget): Binding => {
  const entry = { ...binding, target };
  bindings.set(binding.get, entry);
  bindings.set(binding.set, entry);
  return binding;
};

const getAccessorBinding = (descriptor: PropertyDescriptor | undefined, accessor: keyof Binding) => {
  const method = descriptor?.[accessor];
  return method && bindings.get(method);
};

// An explicit stub of either accessor breaks the generated pair.
const getBinding = (descriptor?: PropertyDescriptor) => {
  // Each scheduled setter is unique. Two parameters can share a user getter.
  const binding = getAccessorBinding(descriptor, 'set');
  return descriptor && binding && binding.get === descriptor.get && binding.set === descriptor.set
    ? binding
    : undefined;
};

// A scheduler can wrap a setter independently of the getter that reads this field.
export const copySetterBinding = (set: Binding['set'], original: Binding['set']): void => {
  const binding = bindings.get(original);
  if (binding) {
    bindings.set(set, binding);
  }
};

export const markScheduledBinding = (binding: Binding, descriptor?: PropertyDescriptor) => {
  const getter = getAccessorBinding(descriptor, 'get');
  const setter = getAccessorBinding(descriptor, 'set');
  if (!getter && !setter && descriptor?.set) {
    // Keep an existing accessor pair available for stubbing and copying.
    bindings.set(binding.set, binding);
  } else if (getter === setter) {
    markBinding(binding, getter ? getter.target : binding.get);
  } else if (setter) {
    // Keep the surviving proxy's origin without restoring a broken pair.
    bindings.set(binding.set, setter);
  }

  // A replacement setter still belongs to the user when the proxy getter survives.
  return setter ? undefined : descriptor?.set;
};

const getBindingTarget = (descriptor: PropertyDescriptor | undefined, accessor: keyof Binding) => {
  const target = getAccessorBinding(descriptor, accessor)?.target;
  return typeof target === 'object' ? target : undefined;
};

// JavaScript treats numeric property keys and their string forms as the same field.
export const getBindingKey = (key: keyof any) => (typeof key === 'number' ? String(key) : key);

export const getBindingReader = (instance: object, key: keyof any) =>
  getBindingTarget(Object.getOwnPropertyDescriptor(instance, key), 'get');

export const getBindingSource = (instance: object, key: keyof any) => getBindingReader(instance, key)?.source;

export const getPairedSetter = (descriptor?: PropertyDescriptor) => getAccessorBinding(descriptor, 'get')?.set;

// Follow aliases without reading user getters. A copy can introduce a cycle or encounter an existing one.
const resolveBinding = (owner: object, name: string | symbol, target?: BindingTarget, accessor?: keyof Binding) => {
  let instance = owner;
  let key = name;
  const seen = new Set<BindingSource>();
  while (typeof target === 'object') {
    if ((target.source === owner && target.key === name) || seen.has(target)) {
      return undefined;
    }
    seen.add(target);
    instance = target.source;
    key = target.key;
    const property = helperExtractPropertyDescriptor(instance, key);
    const nested = accessor ? getAccessorBinding(property, accessor) : getBinding(property);
    // A scheduled user setter has no target. Its property still exposes the underlying stub.
    if (!nested || (accessor === 'set' && !nested.target)) {
      return { instance, key, property, path: seen };
    }
    target = nested.target;
  }
  return { instance, key, read: target, path: seen };
};

const resolveReadBinding = (instance: object, name: string | symbol, descriptor?: PropertyDescriptor) => {
  const target = getAccessorBinding(descriptor, 'get')?.target;
  return target && resolveBinding(instance, name, target, 'get');
};

// Follow copied accessors independently. Only generated readers can safely expose their stored value.
export const getBindingMembers = (instance: object, name: string | symbol, descriptor: PropertyDescriptor) => {
  const getter = resolveReadBinding(instance, name, descriptor);
  const target = getBindingTarget(descriptor, 'set');
  const setter = target && resolveBinding(instance, name, target, 'set');
  if (!getter && !setter) {
    return descriptor;
  }
  return {
    value: getter?.read ? getter.read() : getter?.property?.value,
    get: getter?.property?.get ?? descriptor.get,
    set: setter?.property?.set ?? descriptor.set,
  };
};

// A custom setter can write locally while the surviving getter still reads the shared parameter.
export const getReadBinding = (instance: object, key: keyof any) => {
  const name = getBindingKey(key);
  const descriptor = helperExtractPropertyDescriptor(instance, name);
  return resolveReadBinding(instance, name, descriptor) ?? { instance, key: name, path: undefined };
};

// A copied setter can store an emitted value on a different field from the one read by the getter.
export const getWriteBinding = (instance: object, key: keyof any) => {
  const name = getBindingKey(key);
  const target = getBindingTarget(helperExtractPropertyDescriptor(instance, name), 'set');
  return target && resolveBinding(instance, name, target, 'set');
};

export const createsBindingCycle = (owner: object, name: string | symbol, descriptor: PropertyDescriptor): boolean => {
  // A copy retains each accessor independently, even if its counterpart was replaced.
  const getter = getBindingTarget(descriptor, 'get');
  const setter = getBindingTarget(descriptor, 'set');
  return (
    (!!getter && !resolveBinding(owner, name, getter, 'get')) ||
    (!!setter && !resolveBinding(owner, name, setter, 'set'))
  );
};

export const getStubBinding = (owner: object, name: string | symbol, descriptor?: PropertyDescriptor) => {
  const binding = getBinding(descriptor);
  const member = binding && resolveBinding(owner, name, binding.target);
  if (!binding || !member) {
    return undefined;
  }
  const { set } = binding;
  const { instance, key } = member;
  if ('property' in member) {
    const { property } = member;
    // A read-only parameter can only be stubbed on the wrapper.
    if (
      !property?.set &&
      ((property && !property.writable) ||
        (!Object.isExtensible(instance) && !Object.prototype.hasOwnProperty.call(instance, key)))
    ) {
      return undefined;
    }
    return { instance, key, set, value: property?.value, accessor: !!property?.set };
  }
  // Only a generated data binding supplies a safe reader. A scheduled user setter can still accept writes.
  return { instance, key, set, read: member.read, value: member.read?.(), accessor: !member.read };
};
