import { DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import { DebugNodeSelector, Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { isNgDef } from '../../common/func.is-ng-def';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgsName from '../func.parse-find-args-name';
import { getDirectiveTokens } from '../func.parse-provider-tokens-directives';

import funcGetMockFormField from './func.get-mock-form-field';
import funcGetModelControl from './func.get-model-control';
import funcGetVca, { getVcaMethod } from './func.get-vca';
import isNativeControl, { isDisabledControl } from './func.is-native-control';
import markForNextCheck from './func.mark-for-next-check';
import triggerInput from './func.trigger-input';

const getRadioValue = (el: DebugElement, accessor: { instance?: unknown }): unknown => {
  // A mocked binding exposes the control directly. Its radio directive still owns the typed option.
  if (accessor instanceof coreForm.AbstractControl || accessor instanceof coreForm.NgModel) {
    for (const token of getDirectiveTokens(el)) {
      if (isNgDef(token, 'd') && getSourceOfMock(token) === coreForm.RadioControlValueAccessor) {
        return el.injector.get(token).value;
      }
    }
  }

  // A custom accessor's value can be the current model instead of the option.
  return accessor.instance instanceof coreForm.RadioControlValueAccessor
    ? accessor.instance.value
    : el.nativeElement.value;
};

const getKnownChange = (el: DebugElement, valueAccessor: any, value: any): ((current: unknown) => void) | undefined => {
  const element = el.nativeElement;
  const radio = element.tagName === 'INPUT' && element.type === 'radio' && typeof value === 'boolean';
  // Only selection writes the option. A focus listener can still change its value.
  if (radio && !value) {
    return () => undefined;
  }
  const readValue = (current: unknown) => (radio ? getRadioValue(el, valueAccessor) : current);

  if (coreForm && valueAccessor instanceof coreForm.AbstractControl) {
    return current => valueAccessor.setValue(readValue(current));
  }

  if (coreForm && valueAccessor instanceof coreForm.NgModel) {
    return current => valueAccessor.update.emit(readValue(current));
  }

  if (isMockControlValueAccessor(valueAccessor.instance)) {
    return current => valueAccessor.instance.__simulateChange(readValue(current));
  }

  return undefined;
};

const hasListener = (el: DebugElement): boolean =>
  el.listeners.some(listener => listener.name === 'input' || listener.name === 'change');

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
  let nativeControl = false;
  if (!valueAccessor) {
    const modelControl = funcGetModelControl(el);
    if (modelControl) {
      modelControl.change(value);
      markForNextCheck(el);

      return;
    }
    nativeControl = !hasListener(el) && isNativeControl(el);
    valueAccessor = funcGetVca(el, hasListener(el) || nativeControl, '__simulateChange') || {};
  }
  const change = getKnownChange(el, valueAccessor, value);
  if (change || hasListener(el) || nativeControl) {
    triggerInput(el, value, valueAccessor, change);
    markForNextCheck(el);

    return;
  }

  const method = getVcaMethod(valueAccessor, keys, methodName);
  valueAccessor.writeValue(value);
  valueAccessor[method](value);
  markForNextCheck(el);
};
