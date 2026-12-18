import { DebugNode } from '@angular/core';

import coreForm from '../../common/core.form';
import coreInjector from '../../common/core.injector';
import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { MockControlValueAccessor } from '../../common/mock-control-value-accessor';
import { MockControlValueAccessorProxy } from '../../common/mock-control-value-accessor-proxy';
import helperExtractMethodsFromPrototype from '../../mock-service/helper.extract-methods-from-prototype';
import helperExtractPropertyDescriptor, {
  getInstanceConstructor,
} from '../../mock-service/helper.extract-property-descriptor';

const message = [
  'Cannot find ControlValueAccessor on the element.',
  'If it is a mock input with [formControlName],',
  'you need either to avoid mocking ReactiveFormsModule',
  'or to avoid accessing the control in such a way,',
  'because this tests ReactiveFormsModule instead of own implementation.',
].join(' ');

const isUsable = (accessor: unknown, operation?: keyof MockControlValueAccessor): boolean =>
  !operation || !(accessor instanceof MockControlValueAccessorProxy) || accessor.isRegistered(operation);

// A real accessor may expose a different control through an application field named instance.
export const getMockAccessor = (accessor: unknown) =>
  accessor instanceof MockControlValueAccessorProxy && isMockControlValueAccessor(accessor.instance)
    ? accessor.instance
    : undefined;

export const getVcaMethod = (accessor: Record<string, unknown>, keys: string[], methodName?: string) => {
  const candidates = methodName ? [methodName] : keys;
  for (const key of candidates) {
    const callback = accessor[key];
    // An accessor can shadow a built-in name with an application callback.
    if (
      key in Object.prototype &&
      (!helperExtractPropertyDescriptor(accessor, key) ||
        (key === 'constructor' && callback === getInstanceConstructor(accessor)))
    ) {
      continue;
    }
    if (typeof callback === 'function') {
      // A getter can return a different callback after writeValue.
      return (...args: [] | [unknown]) => Function.prototype.apply.call(callback, accessor, args);
    }
  }

  const methods = helperExtractMethodsFromPrototype(accessor).filter(method => typeof method === 'string');
  throw new Error(
    [
      'Unsupported type of ControlValueAccessor,',
      `please ensure it has '${candidates[0]}' method.`,
      `If it is a 3rd-party library, please provide the correct name of the method in the 'methodName' parameter.`,
      'Possible Names: ' + methods.join(', ') + '.',
    ].join(' '),
  );
};

export const getNgControl = (el: DebugNode) =>
  coreForm && el.providerTokens.indexOf(coreForm.NgControl) !== -1 && coreInjector(coreForm.NgControl, el.injector);

export default (
  el: DebugNode,
  optional = false,
  operation?: keyof MockControlValueAccessor,
): Record<keyof any, any> | undefined => {
  const ngControl = getNgControl(el);
  const valueAccessor = ngControl?.valueAccessor;
  if (valueAccessor && isUsable(valueAccessor, operation)) {
    return valueAccessor;
  }
  // Angular has connected the model outputs. A direct form write would bypass its update policy.
  if (optional && ngControl?.customControlHost) {
    return undefined;
  }

  // A signal field can expose NgControl without a CVA. Its ancestors' legacy controls
  // must not be used as fallbacks for that field.
  const formControlDirective =
    coreForm &&
    el.providerTokens.indexOf(coreForm.FormControlDirective) !== -1 &&
    coreInjector(coreForm.FormControlDirective, el.injector);
  if (formControlDirective?.form) {
    return formControlDirective.form;
  }

  const ngModel =
    coreForm && el.providerTokens.indexOf(coreForm.NgModel) !== -1 && coreInjector(coreForm.NgModel, el.injector);
  if (ngModel && operation !== '__simulateTouch') {
    return ngModel;
  }

  const valueAccessors =
    !valueAccessor &&
    coreForm &&
    ngControl &&
    el.providerTokens.indexOf(coreForm.NG_VALUE_ACCESSOR) !== -1 &&
    coreInjector(coreForm.NG_VALUE_ACCESSOR, el.injector);
  if (valueAccessors?.length) {
    // Match signal forms: Angular 22 selects custom/built-in/default accessors,
    // while Angular 21 uses the first provider.
    // Select before checking registration so invalid candidate combinations still fail.
    const selected = coreForm.selectValueAccessor
      ? coreForm.selectValueAccessor(ngControl, valueAccessors)
      : valueAccessors[0];
    if (isUsable(selected, operation)) {
      return selected;
    }
  }

  if (optional) {
    return undefined;
  }

  throw new Error(message);
};
