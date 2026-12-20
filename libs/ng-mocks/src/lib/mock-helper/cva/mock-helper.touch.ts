import { DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import { DebugNodeSelector, Type } from '../../common/core.types';
import { formEvents } from '../../common/ng-mocks-form-listeners';
import mockHelperTrigger from '../events/mock-helper.trigger';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgsName from '../func.parse-find-args-name';

import funcGetMockFormField from './func.get-mock-form-field';
import funcGetModelControl from './func.get-model-control';
import funcGetVca, { getMockAccessor, getVcaMethod } from './func.get-vca';
import isNativeControl, { hasFormListener, isDisabledControl } from './func.is-native-control';
import markForNextCheck from './func.mark-for-next-check';

const getKnownTouch = (valueAccessor: any): (() => void) | undefined => {
  if (coreForm && valueAccessor instanceof coreForm.AbstractControl) {
    return () => valueAccessor.markAsTouched();
  }

  const mock = getMockAccessor(valueAccessor);
  return mock ? () => mock.__simulateTouch() : undefined;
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

  let valueAccessor = funcGetVca(el, true, '__simulateTouch');
  if (isDisabledControl(el, valueAccessor)) {
    return;
  }

  const mockField = funcGetMockFormField(el, valueAccessor, methodName);
  if (mockField) {
    mockField.touch();

    return;
  }
  let fallback: (() => void) | undefined;
  if (!valueAccessor) {
    const modelControl = funcGetModelControl(el);
    if (modelControl?.touch) {
      modelControl.touch();

      return;
    }
    fallback = modelControl?.fallback;
  }
  const useListener =
    !fallback &&
    !!el.nativeElement &&
    hasFormListener(el, formEvents.registerOnTouched, valueAccessor, methodName, keys);
  const nativeControl = !valueAccessor && !useListener && isNativeControl(el);
  if (!valueAccessor && !fallback) {
    valueAccessor = funcGetVca(el, useListener || nativeControl, '__simulateTouch') || {};
  }
  const touch = fallback ?? getKnownTouch(valueAccessor);
  if (touch && !el.nativeElement) {
    touch();
    markForNextCheck(el);
    return;
  }
  if (touch || useListener || nativeControl) {
    mockHelperTrigger(el, 'focus');
    if (!isDisabledControl(el, valueAccessor)) {
      if (touch) {
        touch();
      }
      mockHelperTrigger(el, 'blur');
      // A renderer listener can update an OnPush view outside Angular's host listeners.
      markForNextCheck(el);
    }

    return;
  }

  const method = getVcaMethod(valueAccessor!, keys, methodName);
  method();
  markForNextCheck(el);
};
