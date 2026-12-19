import { DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import { DebugNodeSelector, Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { isNgDef } from '../../common/func.is-ng-def';
import { formEvents } from '../../common/ng-mocks-form-listeners';
import { hasTemplateBinding } from '../crawl/detect-selectors-from-node';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgsName from '../func.parse-find-args-name';

import funcGetMockFormField from './func.get-mock-form-field';
import funcGetModelControl, { getControlDirectives } from './func.get-model-control';
import funcGetVca, { getMockAccessor, getVcaMethod } from './func.get-vca';
import isNativeControl, { hasFormListener, isDisabledControl } from './func.is-native-control';
import markForNextCheck from './func.mark-for-next-check';
import triggerInput from './func.trigger-input';

const getRadioValue = (el: DebugElement, accessor?: unknown): unknown => {
  if (accessor instanceof coreForm.RadioControlValueAccessor) {
    return accessor.value;
  }
  // A bound option can be an object or false. Only the radio directive retains its type.
  const { tokens, getInstance } = getControlDirectives(el);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (isNgDef(token, 'd') && getSourceOfMock(token) === coreForm.RadioControlValueAccessor) {
      const option = getInstance(index)!.value;
      if (!accessor) {
        return option;
      }
      // Ivy can list a listener and an input only once. Preserve an explicit undefined
      // for direct callbacks. A mock with only a listener uses the native default.
      const bound =
        option === undefined && !isMockControlValueAccessor(accessor)
          ? hasTemplateBinding(el, 'value')
          : hasTemplateBinding(el, 'value', option);
      return bound ? option : el.nativeElement.value;
    }
  }

  return el.nativeElement.value;
};

const getKnownChange = (
  el: DebugElement,
  valueAccessor: any,
  radio?: boolean,
): ((current: unknown) => void) | undefined => {
  // Only selection writes the option. A focus listener can still change its value.
  if (radio === false) {
    return () => undefined;
  }
  const readValue = (current: unknown, mock?: unknown) => (radio ? getRadioValue(el, mock) : current);

  if (coreForm && valueAccessor instanceof coreForm.AbstractControl) {
    return current => valueAccessor.setValue(readValue(current));
  }

  if (coreForm && valueAccessor instanceof coreForm.NgModel) {
    return current => valueAccessor.update.emit(readValue(current));
  }

  const mock = getMockAccessor(valueAccessor);
  return mock ? current => mock.__simulateChange(readValue(current, mock)) : undefined;
};

const keys = [
  'onChange',
  'onChangeCallback',
  'onChangeCb',
  'onChangeClb',
  'onChangeFn',

  '_onChange',
  '_onChangeCallback',
  '_onChangeCb',
  '_onChangeClb',
  '_onChangeFn',

  'changeFn',
  '_changeFn',

  'onModelChange',

  'cvaOnChange',
  'cvaOnChangeCallback',
  'cvaOnChangeCb',
  'cvaOnChangeClb',
  'cvaOnChangeFn',

  '_cvaOnChange',
  '_cvaOnChangeCallback',
  '_cvaOnChangeCb',
  '_cvaOnChangeClb',
  '_cvaOnChangeFn',

  '_controlValueAccessorChangeFn',
];

export default (selector: Type<any> | DebugNodeSelector, value: any, methodName?: string): void => {
  const el = mockHelperFind(funcGetLastFixture(), selector, undefined);
  if (!el) {
    throw new Error(`Cannot find an element via ngMocks.change(${funcParseFindArgsName(selector)})`);
  }

  // Disabled native controls receive no events. Leave their DOM value in sync with the model.
  if (isDisabledControl(el)) {
    return;
  }

  let valueAccessor = funcGetVca(el, true, '__simulateChange');
  const mockField = funcGetMockFormField(el, valueAccessor, methodName);
  if (mockField) {
    mockField.change(value);
    markForNextCheck(el);

    return;
  }
  if (!valueAccessor) {
    const modelControl = funcGetModelControl(el);
    if (modelControl) {
      modelControl.change(value);
      markForNextCheck(el);

      return;
    }
  }
  const useListener = hasFormListener(el, formEvents.registerOnChange, valueAccessor, methodName, keys);
  const nativeControl = !valueAccessor && !useListener && isNativeControl(el);
  if (!valueAccessor) {
    valueAccessor = funcGetVca(el, useListener || nativeControl, '__simulateChange') || {};
  }
  const element = el.nativeElement;
  const input = element?.tagName === 'INPUT' && typeof value === 'boolean' ? element.type : undefined;
  const change = getKnownChange(el, valueAccessor, input === 'radio' ? value : undefined);
  if (change || useListener || nativeControl) {
    triggerInput(el, value, valueAccessor, change);
    markForNextCheck(el);

    return;
  }

  const method = getVcaMethod(valueAccessor, keys, methodName);
  // Direct callbacks bypass the native events that normally update the checked state.
  if (input === 'radio' || input === 'checkbox') {
    element.checked = value;
  }
  const model = input === 'radio' ? getRadioValue(el, valueAccessor) : value;
  valueAccessor.writeValue(model);
  method(model);
  markForNextCheck(el);
};
