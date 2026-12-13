import { AnyType, DirectiveIo } from '../common/core.types';
import funcDirectiveIoParse, { findBinding } from '../common/func.directive-io-parse';

import collectDeclarations from './collect-declarations';

// Keep inherited fields on the instance. Within one declaration only the first
// field for an inherited public name receives the binding.
export default (source: AnyType<unknown>, bindings: DirectiveIo[], key: 'inputs' | 'outputs'): DirectiveIo[] => {
  const inherited = collectDeclarations(Object.getPrototypeOf(source))[key];
  if (inherited.length === 0) {
    return bindings;
  }
  return bindings.filter(binding => {
    const { name, alias } = funcDirectiveIoParse(binding);
    const publicName = alias || name;
    return !findBinding(inherited, publicName) || findBinding(bindings, publicName)!.name === name;
  });
};
