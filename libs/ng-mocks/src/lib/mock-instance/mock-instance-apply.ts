import ngMocksUniverse from '../common/ng-mocks-universe';
import mockHelperStubMember from '../mock-helper/mock-helper.stub-member';

// Named overrides receive only the supplied member, unlike a user initializer
// which can retain an earlier method in a closure.
export const memberOverrides = new WeakMap<object, boolean>();

export default (def: any): any[] => {
  const callbacks = [];

  const config = ngMocksUniverse.configInstance.get(def);
  if (config?.overloads) {
    for (const [name, stub, encapsulation] of config.overloads) {
      if (name === undefined) {
        callbacks.push(stub);
      } else {
        const apply = (instance: any) => {
          mockHelperStubMember(instance, name, stub, encapsulation);
        };
        memberOverrides.set(apply, true);
        callbacks.push(apply);
      }
    }
  }

  return callbacks;
};
