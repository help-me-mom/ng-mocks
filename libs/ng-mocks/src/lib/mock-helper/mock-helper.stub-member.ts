import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import {
  getMemberDescriptor,
  getStubValue,
  isolateAccessors,
  rememberStub,
  writeBinding,
} from '../mock-service/helper.mock';

export default <T extends object>(instance: T, key: any, value: any, encapsulation?: 'get' | 'set'): any => {
  const name = typeof key === 'number' ? String(key) : key;
  if (!encapsulation && writeBinding(instance, name, value)) {
    return value;
  }

  const def = helperExtractPropertyDescriptor(instance, key) ?? {};
  if (encapsulation && !Object.prototype.hasOwnProperty.call(instance, key)) {
    isolateAccessors(def, key);
  }
  Object.defineProperty(instance, key, getMemberDescriptor(def, value, encapsulation));
  const shared = !!encapsulation && getStubValue(def, encapsulation) !== value;
  rememberStub(instance, name, { [encapsulation ?? 'value']: value }, shared);

  return value;
};
