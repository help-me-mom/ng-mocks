import { createsBindingCycle, getBindingKey, renameBindingGetter } from '../mock-render/func.binding';
import { renameScheduledSetter } from '../mock-render/func.install-zoneless-input-scheduler';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { defineMember, getStubValue, isolateAccessors, rememberStub, writeBinding } from '../mock-service/helper.mock';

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
    isolateAccessors(instance, name, def);
  }
  const member =
    encapsulation === 'get'
      ? renameBindingGetter(value, name)
      : encapsulation === 'set'
        ? renameScheduledSetter(instance, name, value)
        : value;
  defineMember(instance, name, def, member, encapsulation);
  const shared = !!encapsulation && def[encapsulation] !== value && getStubValue(def, encapsulation) !== value;
  rememberStub(instance, name, descriptor, shared);

  return value;
};
