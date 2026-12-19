import { DebugElement, DebugNode, Type } from '@angular/core';

import funcDirectiveIoParse from '../../common/func.directive-io-parse';
import funcIsMock from '../../common/func.is-mock';

import funcFindBoundFormField, { getFormFieldInputs } from './func.find-bound-form-field';

const isRealField = (instance: unknown, declaration?: Type<unknown>): instance is object => {
  if (!instance || typeof instance !== 'object' || funcIsMock(instance)) {
    return false;
  }

  try {
    return getFormFieldInputs(declaration ?? instance.constructor).some(definition => {
      const input = funcDirectiveIoParse(definition);

      return !!input.isSignal && (input.alias || input.name) === 'formField';
    });
  } catch {
    return false;
  }
};

export const getBoundFormField = (el: DebugNode) =>
  funcFindBoundFormField(el, (instance, declaration) => (isRealField(instance, declaration) ? instance : undefined));

export const isNativeFormElement = (el: DebugElement): boolean =>
  ['INPUT', 'TEXTAREA', 'SELECT'].indexOf(el.nativeElement?.tagName) !== -1;

// Angular can register native field listeners outside DebugElement.listeners.
export default (el: DebugElement): boolean => isNativeFormElement(el) && !!getBoundFormField(el);
