import { getGlobalState } from '../common/ng-mocks-universe';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

// Stubs can copy public bindings between fixtures or onto a plain object.
export const wrapperFields = getGlobalState('render:fields', () => new WeakMap<object, Set<string | symbol>>());
export const wrapperValueKeys = getGlobalState(
  'render:valueKeys',
  () => new WeakMap<object, ReadonlyArray<string | symbol>>(),
);

// Some Ivy compilers forward template styling inputs without recording their names on the anchor.
export const anchorInputs = getGlobalState('render:anchorInputs', () => new WeakMap<object, readonly PropertyKey[]>());

type Binding = { get: (name?: string | symbol) => unknown; set: (value: unknown) => void };
type BindingSource = { source: Record<keyof any, unknown>; key: string | symbol; get: Binding['get'] };
type BindingTarget = BindingSource | { read?: () => unknown; key: string | symbol; owner?: object; prototype?: object };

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

export const getBindingTarget = (descriptor: PropertyDescriptor | undefined, accessor: keyof Binding) => {
  const target = getAccessorBinding(descriptor, accessor)?.target;
  return target && 'source' in target ? target : undefined;
};

export const getStubGetter = (descriptor?: PropertyDescriptor) =>
  getBindingTarget(descriptor, 'get')?.get ?? descriptor?.get;

// One wrapper can use the same getter as a method and as data. A getter receives no property name.
export const renameBindingGetter = (get: Binding['get'], name: string | symbol) => {
  const binding = bindings.get(get);
  if (!binding?.target || !('source' in binding.target)) {
    return get;
  }
  const target = binding.target;
  if (target.key === name) {
    return target.get;
  }
  const renamed = function (this: object) {
    return target.get.call(this, name);
  };
  bindings.set(renamed, binding);
  return renamed;
};

// An explicit stub of either accessor breaks the generated pair.
const getBinding = (descriptor?: PropertyDescriptor) => {
  // Each scheduled setter is unique. Two parameters can share a user getter.
  const binding = getAccessorBinding(descriptor, 'set');
  if (!descriptor || !binding || binding.set !== descriptor.set) {
    return undefined;
  }
  // Scheduling another copy can replace the entry for a shared getter while retaining its source.
  return binding.get === descriptor.get || (binding.target && binding.target === getBindingTarget(descriptor, 'get'))
    ? binding
    : undefined;
};

// Keep the original getter and target, but use the setter installed on this copy.
export const copySetterBinding = (set: Binding['set'], original: Binding['set']): void => {
  const binding = bindings.get(original);
  if (binding) {
    bindings.set(set, { ...binding, set });
  }
};

export const markScheduledBinding = (
  binding: Binding,
  owner: object,
  key: keyof any,
  descriptor?: PropertyDescriptor,
): void => {
  const getter = getAccessorBinding(descriptor, 'get');
  const setter = getAccessorBinding(descriptor, 'set');
  if (!getter && !setter && descriptor?.set) {
    // Keep an existing accessor pair available for stubbing and copying.
    bindings.set(binding.set, binding);
  } else if (getter === setter) {
    markBinding(binding, getter ? getter.target : { read: binding.get, key: getBindingKey(key), owner });
  } else if (setter) {
    // Another copy may have scheduled the shared getter first.
    copySetterBinding(binding.set, setter.set);
  }
};

// JavaScript treats numeric property keys and their string forms as the same field.
export const getBindingKey = (key: keyof any) => (typeof key === 'number' ? String(key) : key);

export const getBindingReader = (instance: object, key: keyof any) =>
  getBindingTarget(Object.getOwnPropertyDescriptor(instance, key), 'get');

export const getBindingSource = (instance: object, key: keyof any) => getBindingReader(instance, key)?.source;

export const getPairedSetter = (descriptor?: PropertyDescriptor) => getAccessorBinding(descriptor, 'get')?.set;

// A binding installed on a prototype also applies to descendants unless a nearer property shadows it.
export const getAccessorOwner = (source: object, key: string | symbol, installingOn?: object) => {
  let owner = source;
  while (owner && owner !== installingOn && !Object.prototype.hasOwnProperty.call(owner, key)) {
    owner = Object.getPrototypeOf(owner);
  }
  return owner;
};

// An accessor copied to another object still belongs to its source. Inheritance keeps the receiver.
export const isInheritedBinding = (instance: object, key: keyof any, owner: object) =>
  instance !== owner && getAccessorOwner(instance, getBindingKey(key)) === owner;

// Follow aliases without reading user getters. A copy can introduce a cycle or encounter an existing one.
const resolveBinding = (owner: object, name: string | symbol, target?: BindingTarget, accessor?: keyof Binding) => {
  let instance = owner;
  let key = name;
  const seen = new Set<BindingSource>();
  while (target && 'source' in target) {
    if ((target.key === name && getAccessorOwner(target.source, name, owner) === owner) || seen.has(target)) {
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
  // The first assignment to inherited data stores an output or stub on the child.
  if (target?.owner && accessor !== 'get' && target.read && isInheritedBinding(instance, key, target.owner)) {
    return { instance, key, path: seen, inherited: true };
  }
  // A generated reader keeps its storage key when its accessors are copied under another name.
  return { instance, key: target?.key ?? key, read: target?.read, path: seen };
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
  return resolveReadBinding(instance, name, descriptor) ?? { instance, key: name, path: undefined, read: undefined };
};

// A copied setter can store an emitted value on a different field from the one read by the getter.
export const getWriteBinding = (instance: object, key: keyof any) => {
  const name = getBindingKey(key);
  const target = getAccessorBinding(helperExtractPropertyDescriptor(instance, name), 'set')?.target;
  return target && resolveBinding(instance, name, target, 'set');
};

// A class member can read through several prototypes until an assignment shadows it.
const reachesOwner = (
  owner: object,
  name: string | symbol,
  descriptor: PropertyDescriptor,
  accessor: keyof Binding,
) => {
  let target = getAccessorBinding(descriptor, accessor)?.target;
  const seen = new Set<BindingTarget>();
  while (target) {
    const source = 'source' in target ? target.source : target.prototype;
    if (!source) {
      break;
    }
    if ((target.key === name && getAccessorOwner(source, name, owner) === owner) || seen.has(target)) {
      return true;
    }
    seen.add(target);
    target = getAccessorBinding(helperExtractPropertyDescriptor(source, target.key), accessor)?.target;
  }
  return false;
};

// A copy retains each accessor independently, even if its counterpart was replaced.
export const createsBindingCycle = (owner: object, name: string | symbol, descriptor: PropertyDescriptor) =>
  (!!descriptor.get && reachesOwner(owner, name, descriptor, 'get')) ||
  (!!descriptor.set && reachesOwner(owner, name, descriptor, 'set'));

export const getStubBinding = (owner: object, name: string | symbol, descriptor?: PropertyDescriptor) => {
  const binding = getBinding(descriptor);
  const member = binding && resolveBinding(owner, name, binding.target);
  if (!binding || !member) {
    return undefined;
  }
  const { set } = binding;
  const { instance, key } = member;
  if (member.inherited) {
    // A frozen child cannot shadow the field. Keep the stub on the wrapper.
    if (!Object.isExtensible(instance)) {
      return undefined;
    }
    // The child's own reader only exists after the setter installs its first value.
    return {
      instance,
      key,
      set,
      accessor: false,
      value: undefined,
      get read() {
        return getReadBinding(instance, key).read;
      },
    };
  }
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
