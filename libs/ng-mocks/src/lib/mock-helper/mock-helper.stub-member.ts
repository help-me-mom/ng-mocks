import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { getMemberDescriptor, isolateAccessors, rememberStub } from '../mock-service/helper.mock';

export default <T extends object>(instance: T, key: any, value: any, encapsulation?: 'get' | 'set'): any => {
  const def = helperExtractPropertyDescriptor(instance, key) ?? {};

  if (!encapsulation && def.set && Object.getOwnPropertyDescriptor(def.set, '__ngMocksProxy')?.value === true) {
    def.set(value);

    return value;
  }

  if (encapsulation && !Object.prototype.hasOwnProperty.call(instance, key)) {
    isolateAccessors(def, key);
  }
  Object.defineProperty(instance, key, getMemberDescriptor(def, value, encapsulation));
  const shared = !!encapsulation && def[encapsulation] !== value;
  rememberStub(instance, typeof key === 'number' ? String(key) : key, { [encapsulation ?? 'value']: value }, shared);

  return value;
};
