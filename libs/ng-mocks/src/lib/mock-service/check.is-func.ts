import { getDependencyFlag, readField } from '../common/core.helpers';
import getFunctionSource from '../common/func.get-function-source';

import checkIsObjectPrototype, { getConstructorPrototype } from './check.is-object-prototype';
import { getPrototypeKeys } from './helper.extract-methods-from-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';

// Ignore empty metadata fields without running static getters.
const isAngularClass = (value: object): boolean => {
  for (const key of ['ɵprov', '__annotations__', '__parameters__', 'parameters']) {
    const descriptor = key in value && helperExtractPropertyDescriptor(value, key);
    // Legacy Angular reads a parameter list. A query dictionary can belong to a callable.
    if (descriptor && (descriptor.get || (key === 'parameters' ? Array.isArray(descriptor.value) : descriptor.value))) {
      return true;
    }
  }
  const decorators = 'decorators' in value && readField(value, 'decorators');
  if (Array.isArray(decorators)) {
    for (const decorator of decorators) {
      if (decorator && getDependencyFlag(getConstructorPrototype(readField(decorator, 'type')))) {
        return true;
      }
    }
  }
  return false;
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const guessClass = (name: string, proto: string, value: any): boolean => {
  // unnamed classes can be class_N
  if (/^class_\d+$/.test(name)) {
    return true;
  }

  // Ordinary functions have a non-enumerable constructor. ES5 inheritance
  // helpers can assign an enumerable constructor as the only own member.
  const prototype: object = Object.getOwnPropertyDescriptor(value, 'prototype')!.value;
  const parent = Object.getPrototypeOf(prototype);
  if (
    (parent && !checkIsObjectPrototype(parent)) ||
    getPrototypeKeys(prototype).some(key => key !== 'constructor') ||
    Object.prototype.propertyIsEnumerable.call(prototype, 'constructor')
  ) {
    return true;
  }

  // let's consider a capital name and 'this' usage as a class
  const clsCode = name.codePointAt(0);
  if (clsCode && clsCode >= 65 && clsCode <= 90 && /\bthis\./.test(proto)) {
    return true;
  }

  // webpack es5 class
  const regEx = new RegExp(`\\(this,\\s*${escapeRegExp(name)}\\)`);
  if (regEx.test(proto)) {
    return true;
  }

  return false;
};

export default (value: any): boolean => {
  if (typeof value !== 'function') {
    return false;
  }
  if (isAngularClass(value)) {
    return false;
  }
  if (!Object.getOwnPropertyDescriptor(value, 'prototype')?.value) {
    return true;
  }

  const proto = getFunctionSource(value);

  // es2015 class
  // istanbul ignore if
  if (/^class\b/.exec(proto) !== null) {
    return false;
  }

  // Anonymous function expressions can also have prototype methods.
  const cls = /^function(?:\s+([^\s(*]+))?\s*\(/.exec(proto);
  return !cls || !guessClass(cls[1] ?? '', proto, value);
};
