import helperDefinePropertyDescriptor from './helper.define-property-descriptor';
import helperExtractMethodsFromPrototype from './helper.extract-methods-from-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';

export const cloneWithDescriptors = (
  service: (...args: never[]) => unknown,
  copy: (target: object, key: string | symbol, desc?: PropertyDescriptor) => void,
  bindFrom?: object,
  bindTo?: object,
  mock?: (...args: never[]) => unknown,
) => {
  const instance = function (this: unknown, ...args: any[]) {
    return Function.prototype.apply.call(mock || service, bindFrom === this ? bindTo : this, args);
  };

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
