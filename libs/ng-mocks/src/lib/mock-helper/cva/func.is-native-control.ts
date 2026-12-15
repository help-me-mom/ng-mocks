import { DebugElement } from '@angular/core';

import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { MockControlValueAccessorProxy } from '../../common/mock-control-value-accessor-proxy';
import collectDeclarations from '../../resolve/collect-declarations';
import { getBoundInputs } from '../crawl/detect-selectors-from-node';
import isDisabled from '../events/func.is-disabled';
import { getIvyDirectives } from '../func.parse-provider-tokens-directives';

import funcGetVca from './func.get-vca';
import funcHasNativeFormField, { isNativeFormElement } from './func.has-native-form-field';

const formInputs = ['ngModel', 'formControl', 'formControlName', 'formField'];

export const isDisabledControl = (el: DebugElement): boolean => isNativeFormElement(el) && isDisabled(el.nativeElement);

export const hasFormListener = (el: DebugElement, events: string[], namedAccessor?: object): boolean => {
  if (namedAccessor && !isNativeFormElement(el)) {
    return false;
  }
  const found = el.listeners.some(listener => events.indexOf(listener.name) !== -1);
  if (!found || !namedAccessor) {
    return found;
  }

  // Angular can leave the default accessor's listeners on an input after selecting a custom accessor.
  // Ivy also registers listeners from the host metadata on each base directive.
  const ivy = getIvyDirectives(el);
  for (
    let type = namedAccessor.constructor;
    typeof type === 'function' && type !== Function.prototype;
    type = ivy && Object.getPrototypeOf(type)
  ) {
    const declaration = collectDeclarations(type);
    const host = (declaration.Component ?? declaration.Directive)?.host;
    if (events.some(event => declaration.host[`(${event})`] || host?.[`(${event})`])) {
      return true;
    }
  }
  return false;
};

export default (el: DebugElement): boolean => {
  if (!isNativeFormElement(el)) {
    return false;
  }

  // A directive can declare an optional form input without binding it.
  const hasFormBinding = getBoundInputs(el).some(name => formInputs.indexOf(name) !== -1);
  if (!hasFormBinding) {
    return true;
  }

  // Disconnected native mocks still support DOM events without a forms callback.
  const accessor = funcGetVca(el, true);

  return (
    (accessor instanceof MockControlValueAccessorProxy && isMockControlValueAccessor(accessor.instance)) ||
    funcHasNativeFormField(el)
  );
};
