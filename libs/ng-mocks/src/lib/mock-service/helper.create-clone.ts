import helperDefinePropertyDescriptor from './helper.define-property-descriptor';
import helperExtractMethodsFromPrototype from './helper.extract-methods-from-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { getSpyCache } from './spy-cache';

export const cloneWithDescriptors = (
  service: (...args: never[]) => unknown,
  copy: (target: object, key: string | symbol, desc?: PropertyDescriptor) => void,
  bindFrom?: object,
  bindTo?: object,
  mock?: (...args: never[]) => unknown,
) => {
  const callback = mock || service;
  const instance = function (this: unknown, ...args: any[]) {
    return Function.prototype.apply.call(callback, bindFrom === this ? bindTo : this, args);
  };
  // The actual callback lives in the closure, outside the copied descriptors.
  getSpyCache()?.delegates.set(instance, callback);

  const properties: Array<string | symbol> = [];
  const methods = helperExtractMethodsFromPrototype(service, properties);
  for (const prop of [...methods, ...properties]) {
    const desc = helperExtractPropertyDescriptor(service, prop);
    copy(instance, prop, desc);
  }

  return instance;
};

export default (service: any, bindFrom?: object, bindTo?: object, mock?: any): any =>
  cloneWithDescriptors(service, helperDefinePropertyDescriptor, bindFrom, bindTo, mock);
