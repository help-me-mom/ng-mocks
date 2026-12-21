import { DebugElement, Type } from '@angular/core';

import coreForm from '../../common/core.form';
import { noop } from '../../common/core.helpers';
import funcDirectiveIoParse from '../../common/func.directive-io-parse';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import funcIsMock from '../../common/func.is-mock';
import { MockControlValueAccessorProxy } from '../../common/mock-control-value-accessor-proxy';

import funcFindBoundFormField, { getFormFieldInputs } from './func.find-bound-form-field';

interface FieldState {
  disabled?(): boolean;
  controlValue: (() => unknown) & { set(value: any): void };
  markAsTouched(): void;
}

interface MockFieldControl {
  change(value: any): void;
  touch(): void;
}

const readState = (instance: any, declaration?: Type<unknown>): FieldState | undefined => {
  if (!funcIsMock(instance)) {
    return undefined;
  }

  try {
    const source = getSourceOfMock(declaration ?? instance.constructor);
    for (const definition of getFormFieldInputs(source)) {
      const input = funcDirectiveIoParse(definition);
      if (
        !input.isSignal ||
        (input.alias || input.name) !== 'formField' ||
        typeof instance[input.name] !== 'function'
      ) {
        continue;
      }
      const tree = instance[input.name]();
      const state = typeof tree === 'function' ? tree() : undefined;
      if (
        state?.fieldTree === tree &&
        typeof state?.controlValue === 'function' &&
        typeof state.controlValue.set === 'function' &&
        typeof state.markAsTouched === 'function'
      ) {
        return state;
      }
    }
  } catch {
    // An incomplete mock input is not a usable binding. Field updates happen outside this catch.
  }

  return undefined;
};

const change = (el: DebugElement, state: FieldState, value: any): void => {
  const element = el.nativeElement;
  if (element?.tagName === 'INPUT') {
    if (element.type === 'checkbox') {
      value = !!value;
    } else if (element.type === 'radio' && typeof value === 'boolean') {
      if (!value) {
        return;
      }
      value = element.value;
    }
  }
  // Angular's field operation applies its debounce policy and marks the edit dirty once.
  state.controlValue.set(value);
};

export default (
  el: DebugElement,
  accessor?: Record<keyof any, any>,
  methodName?: string,
): MockFieldControl | undefined => {
  // Accessor lookup has already checked proxy registration for the requested operation.
  if (
    (accessor &&
      (methodName ||
        accessor instanceof MockControlValueAccessorProxy ||
        accessor instanceof coreForm.AbstractControl ||
        accessor instanceof coreForm.NgModel)) ||
    [coreForm.NgModel, coreForm.FormControlDirective, coreForm.FormControlName].some(
      token => el.providerTokens.indexOf(token) !== -1,
    )
  ) {
    return undefined;
  }

  const state = funcFindBoundFormField(el, readState);

  if (state?.disabled?.()) {
    return { change: noop, touch: noop };
  }
  return state ? { change: value => change(el, state, value), touch: () => state.markAsTouched() } : undefined;
};
