import { DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import { DebugNodeSelector, Type } from '../../common/core.types';
import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import mockHelperTrigger from '../events/mock-helper.trigger';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgsName from '../func.parse-find-args-name';

import funcGetMockFormField from './func.get-mock-form-field';
import funcGetModelControl from './func.get-model-control';
import funcGetVca, { getVcaMethod } from './func.get-vca';
import isNativeControl, { hasFormListener, isDisabledControl } from './func.is-native-control';
import markForNextCheck from './func.mark-for-next-check';

const getKnownTouch = (valueAccessor: any): (() => void) | undefined => {
  if (coreForm && valueAccessor instanceof coreForm.AbstractControl) {
    return () => valueAccessor.markAsTouched();
  }

  if (isMockControlValueAccessor(valueAccessor.instance)) {
    return () => valueAccessor.instance.__simulateTouch();
  }

  return undefined;
};

const keys = [
  'onTouched',
  'onTouchedCallback',
  'onTouchedCb',
  'onTouchedClb',
  'onTouchedFn',

  '_onTouched',
  '_onTouchedCallback',
  '_onTouchedCb',
  '_onTouchedClb',
  '_onTouchedFn',

  'markAsTouched',
  '_markAsTouched',

  'onModelTouched',

  'cvaOnTouch',
  'cvaOnTouchCallback',
  'cvaOnTouchCb',
  'cvaOnTouchClb',
  'cvaOnTouchFn',

  '_cvaOnTouch',
  '_cvaOnTouchCallback',
  '_cvaOnTouchCb',
  '_cvaOnTouchClb',
  '_cvaOnTouchFn',
];

export default (sel: Type<any> | DebugElement | DebugNodeSelector, methodName?: string): void => {
  const el = mockHelperFind(funcGetLastFixture(), sel, undefined);
  if (!el) {
    throw new Error(`Cannot find an element via ngMocks.touch(${funcParseFindArgsName(sel)})`);
  }

  if (isDisabledControl(el)) {
    return;
  }

  let valueAccessor = funcGetVca(el, true, '__simulateTouch');
  const mockField = funcGetMockFormField(el, valueAccessor, methodName);
  if (mockField) {
    mockField.touch();

    return;
  }
  const useListener = hasFormListener(el, ['focus', 'blur'], methodName ? valueAccessor : undefined);
  let nativeControl = false;
  if (!valueAccessor) {
    const modelControl = funcGetModelControl(el);
    if (modelControl?.touch) {
      modelControl.touch();

      return;
    }
    nativeControl = !useListener && isNativeControl(el);
    valueAccessor = funcGetVca(el, useListener || nativeControl, '__simulateTouch') || {};
  }
  const touch = getKnownTouch(valueAccessor);
  if (touch || useListener || nativeControl) {
    mockHelperTrigger(el, 'focus');
    if (!isDisabledControl(el)) {
      touch?.();
      mockHelperTrigger(el, 'blur');
    }

    return;
  }

  const method = getVcaMethod(valueAccessor, keys, methodName);
  valueAccessor[method]();
  markForNextCheck(el);
};
