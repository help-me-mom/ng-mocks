import checkIsObjectPrototype from './check.is-object-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';

// Ignore empty metadata fields without running static getters.
const isAngularClass = (value: object): boolean =>
  ['ɵprov', '__annotations__', '__parameters__', 'parameters'].some(key => {
    const descriptor = key in value && helperExtractPropertyDescriptor(value, key);

    return !!descriptor && (!!descriptor.get || descriptor.value !== undefined);
  });

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const guessClass = (name: string, proto: string, value: any): boolean => {
  // unnamed classes can be class_N
  if (/^class_\d+$/.test(name)) {
    return true;
  }

  // Ordinary functions have a non-enumerable constructor. ES5 inheritance
  // helpers can assign an enumerable constructor as the only own member.
  const prototype: object = value.prototype;
  const parent = Object.getPrototypeOf(prototype);
  if (
    (parent && !checkIsObjectPrototype(parent)) ||
    Object.getOwnPropertyNames(prototype).some(key => key !== 'constructor') ||
    Object.prototype.propertyIsEnumerable.call(prototype, 'constructor') ||
    Object.getOwnPropertySymbols(prototype).length > 0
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
  if (!helperExtractPropertyDescriptor(value, 'prototype')?.value) {
    return true;
  }

  const proto = Function.prototype.toString.call(value);

  // es2015 class
  // istanbul ignore if
  if (/^class\b/.exec(proto) !== null) {
    return false;
  }

  const cls = /^function\s+([^\s(]+)\(/.exec(proto);
  if (cls === null) {
    return true;
  }
  if (guessClass(cls[1], proto, value)) {
    return false;
  }

  return true;
};
