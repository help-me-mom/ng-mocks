import { ChangeDetectorRef, DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import { DebugNodeSelector, Type } from '../../common/core.types';
import funcDirectiveIoParse from '../../common/func.directive-io-parse';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { isNgDef } from '../../common/func.is-ng-def';
import helperExtractMethodsFromPrototype from '../../mock-service/helper.extract-methods-from-prototype';
import funcGetPublicProviderKeys from '../crawl/func.get-public-provider-keys';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgsName from '../func.parse-find-args-name';
import { getDirectiveTokens } from '../func.parse-provider-tokens-directives';

import funcGetMockFormField from './func.get-mock-form-field';
import funcGetModelControl from './func.get-model-control';
import funcGetVca from './func.get-vca';
import funcHasMockNativeAccessor from './func.has-mock-native-accessor';
import funcHasNativeFormField from './func.has-native-form-field';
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

const handleKnown = (el: DebugElement, valueAccessor: any, value: any): boolean => {
  const element = el.nativeElement;
  if (element.tagName === 'INPUT' && element.type === 'radio' && typeof value === 'boolean') {
    // A boolean controls the checked state. Only selection writes the option to the model.
    if (!value) {
      return true;
    }
    value = getRadioValue(el, valueAccessor);
  }

  if (coreForm && valueAccessor instanceof coreForm.AbstractControl) {
    valueAccessor.setValue(value);

    return true;
  }

  if (coreForm && valueAccessor instanceof coreForm.NgModel) {
    valueAccessor.update.emit(value);

    return true;
  }

  if (isMockControlValueAccessor(valueAccessor.instance)) {
    valueAccessor.instance.__simulateChange(value);

    return true;
  }

  return false;
};

const hasListener = (el: DebugElement): boolean =>
  el.listeners.some(listener => listener.name === 'input' || listener.name === 'change');

const formInputs = ['ngModel', 'formControl', 'formControlName', 'formField'];

const isUnboundNativeControl = (el: DebugElement): boolean => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].indexOf(el.nativeNode.tagName) === -1) {
    return false;
  }

  // Inspect attached input bindings without constructing unrelated DI providers.
  const injector = el.injector as any;
  const node = injector._tNode;
  if (node) {
    for (const input of formInputs) {
      if (node.inputs?.[input] || node.hostDirectiveInputs?.[input]) {
        return false;
      }
    }

    return true;
  }

  return !funcGetPublicProviderKeys(el).some(key => {
    const config = injector.elDef.element.publicProviders[key];
    if (config.bindings.length === 0) {
      return false;
    }
    const bindings = config.bindings.map(
      (binding: { name: string; nonMinifiedName?: string }) => binding.nonMinifiedName || binding.name,
    );
    return coreReflectDirectiveResolve(config.provider.value).inputs!.some(input => {
      const { name, alias } = funcDirectiveIoParse(input);

      return bindings.indexOf(name) !== -1 && formInputs.indexOf(alias || name) !== -1;
    });
  });
};

// ngMocks.change can update a CVA without Angular's normal input event path.
// Mark the changed element so OnPush views render on the next fixture check.
const markForNextCheck = (el: DebugElement): void => {
  try {
    el.injector.get(ChangeDetectorRef).markForCheck();
  } catch {
    // not all debug nodes expose ChangeDetectorRef
  }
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
    nativeControl =
      !hasListener(el) && (isUnboundNativeControl(el) || funcHasMockNativeAccessor(el) || funcHasNativeFormField(el));
    valueAccessor = funcGetVca(el, hasListener(el) || nativeControl, '__simulateChange') || {};
  }
  if (handleKnown(el, valueAccessor, value) || hasListener(el) || nativeControl) {
    triggerInput(el, value, valueAccessor);
    markForNextCheck(el);

    return;
  }

  for (const key of methodName ? [methodName] : keys) {
    if (typeof valueAccessor[key] === 'function') {
      valueAccessor.writeValue(value);
      valueAccessor[key](value);
      markForNextCheck(el);

      return;
    }
  }

  const methods = helperExtractMethodsFromPrototype(valueAccessor).filter(method => typeof method === 'string');
  throw new Error(
    [
      'Unsupported type of ControlValueAccessor,',
      `please ensure it has '${methodName || 'onChange'}' method.`,
      `If it is a 3rd-party library, please provide the correct name of the method in the 'methodName' parameter.`,
      'Possible Names: ' + methods.join(', ') + '.',
    ].join(' '),
  );
};
