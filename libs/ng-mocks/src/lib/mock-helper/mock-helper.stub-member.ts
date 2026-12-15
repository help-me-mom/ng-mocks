import { getBindingSource, isBinding } from '../mock-render/func.output-binding';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { getMemberDescriptor, isolateAccessors, rememberStub } from '../mock-service/helper.mock';

// Forward value stubs through the wrapper. A read-only source can only be overridden locally.
export const writeBinding = (instance: object, key: keyof any, value: unknown): boolean => {
  const binding = Object.getOwnPropertyDescriptor(instance, key);
  if (!isBinding(binding)) {
    return false;
  }
  const source = getBindingSource(instance, key);
  if (source && source !== instance) {
    const descriptor = helperExtractPropertyDescriptor(source, key);
    if (
      !descriptor?.set &&
      ((descriptor && !descriptor.writable) ||
        (!Object.isExtensible(source) && !Object.prototype.hasOwnProperty.call(source, key)))
    ) {
      return false;
    }
  }
  binding.set(value);
  return true;
};

export default <T extends object>(instance: T, key: any, value: any, encapsulation?: 'get' | 'set'): any => {
  if (!encapsulation && writeBinding(instance, key, value)) {
    return value;
  }

  const def = helperExtractPropertyDescriptor(instance, key) ?? {};
  if (encapsulation && !Object.prototype.hasOwnProperty.call(instance, key)) {
    isolateAccessors(def, key);
  }
  Object.defineProperty(instance, key, getMemberDescriptor(def, value, encapsulation));
  const shared = !!encapsulation && def[encapsulation] !== value;
  rememberStub(instance, typeof key === 'number' ? String(key) : key, { [encapsulation ?? 'value']: value }, shared);

  return value;
};
