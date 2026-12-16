import { createsBindingCycle, getBindingKey, renameBindingGetter } from '../mock-render/func.binding';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import {
  getMemberDescriptor,
  getStubValue,
  isolateAccessors,
  rememberStub,
  writeBinding,
} from '../mock-service/helper.mock';

export default <T extends object>(instance: T, key: any, value: any, encapsulation?: 'get' | 'set'): any => {
  const name = getBindingKey(key);
  const descriptor = { [encapsulation ?? 'value']: value };
  // A copied wrapper accessor can point back to this parameter through other wrappers.
  if (encapsulation && createsBindingCycle(instance, name, descriptor)) {
    return value;
  }
  if (!encapsulation && writeBinding(instance, name, value)) {
    return value;
  }

  const def = helperExtractPropertyDescriptor(instance, key) ?? {};
  if (encapsulation && !Object.prototype.hasOwnProperty.call(instance, key)) {
    isolateAccessors(def, key);
  }
  const member = encapsulation === 'get' ? renameBindingGetter(value, name) : value;
  Object.defineProperty(instance, key, getMemberDescriptor(def, member, encapsulation));
  const shared = !!encapsulation && getStubValue(def, encapsulation) !== value;
  rememberStub(instance, name, descriptor, shared);

  return value;
};
