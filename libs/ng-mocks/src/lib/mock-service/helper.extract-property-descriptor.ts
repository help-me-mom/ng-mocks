import checkIsObjectPrototype, { getConstructorPrototype } from './check.is-object-prototype';

const helperExtractPropertyDescriptor = <T>(service: T, prop: keyof any): PropertyDescriptor | undefined => {
  let prototype = service;
  while (prototype && !checkIsObjectPrototype(prototype)) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, prop);
    if (descriptor) {
      return descriptor;
    }
    prototype = Object.getPrototypeOf(prototype);
  }

  return undefined;
};

// An instance can have its own application field or getter named constructor.
export const getInstanceConstructor = (instance: object) => {
  const constructor = helperExtractPropertyDescriptor(Object.getPrototypeOf(instance), 'constructor')?.value;
  const prototype = getConstructorPrototype(constructor);
  return prototype && Object.prototype.isPrototypeOf.call(prototype, instance) ? constructor : undefined;
};

export default helperExtractPropertyDescriptor;
