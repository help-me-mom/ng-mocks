const objectsDiffer = (prototype: any, source: any): boolean => {
  const prototypeKeys = Object.keys(prototype);
  const sourceKeys = Object.keys(source);
  if (prototypeKeys.length !== sourceKeys.length) {
    return true;
  }
  for (const key of prototypeKeys) {
    if (!Object.prototype.hasOwnProperty.call(source, key) || !Object.is(prototype[key], source[key])) {
      return true;
    }
  }

  return false;
};

export default (prototype: any, source: any): boolean => {
  if (prototype === source) {
    return true;
  }
  // A component can have a disabled template block named "variables".
  if (!prototype || !source || typeof prototype !== 'object' || typeof source !== 'object') {
    return false;
  }

  return !objectsDiffer(prototype, source);
};
