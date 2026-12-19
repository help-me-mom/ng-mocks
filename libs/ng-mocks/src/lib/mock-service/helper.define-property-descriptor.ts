export default (instance: any, prop: keyof any, desc?: PropertyDescriptor): boolean => {
  if (!desc || !instance) {
    return false;
  }

  // istanbul ignore else
  if (Object.defineProperty) {
    // An own property can shadow a locked ancestor without changing it.
    const sourceDesc = Object.getOwnPropertyDescriptor(instance, prop);
    if (sourceDesc?.configurable === false) {
      if (sourceDesc.writable && 'value' in desc) {
        Object.defineProperty(instance, prop, { value: desc.value });
        return true;
      }
      return false;
    }

    Object.defineProperty(instance, prop, {
      ...desc,
      configurable: true,
      ...('get' in desc || 'set' in desc ? {} : { writable: true }),
    });
  } else {
    instance[prop] = desc.value;
  }

  return true;
};
