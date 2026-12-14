import { DebugElement } from '@angular/core';

import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { MockControlValueAccessorProxy } from '../../common/mock-control-value-accessor-proxy';
import { getBoundInputs } from '../crawl/detect-selectors-from-node';
import isDisabled from '../events/func.is-disabled';

import funcGetVca from './func.get-vca';
import funcHasNativeFormField, { isNativeFormElement } from './func.has-native-form-field';

const formInputs = ['ngModel', 'formControl', 'formControlName', 'formField'];

export const isDisabledControl = (el: DebugElement): boolean => isNativeFormElement(el) && isDisabled(el.nativeElement);

// Observers on custom controls can ignore the named callback. Native controls need their DOM events.
export const hasFormListener = (el: DebugElement, events: string[], methodName?: string): boolean =>
  (!methodName || isNativeFormElement(el)) && el.listeners.some(listener => events.indexOf(listener.name) !== -1);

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
