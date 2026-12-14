import equalVariables from './equal-variables';

export default (prototype: any, source: any): boolean => {
  if (Object.is(prototype, source)) {
    return true;
  }
  if (!prototype || !source || typeof prototype !== 'object' || typeof source !== 'object') {
    return false;
  }

  return Object.is(prototype.$implicit, source.$implicit) && equalVariables(prototype.variables, source.variables);
};
