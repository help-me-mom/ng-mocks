import { DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import { isMockControlValueAccessor } from '../../common/func.is-mock-control-value-accessor';
import { isNgDef } from '../../common/func.is-ng-def';
import { MockControlValueAccessorProxy } from '../../common/mock-control-value-accessor-proxy';
import { resolveQueuedValue } from '../../common/ng-mocks-template-overrides';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import collectDeclarations from '../../resolve/collect-declarations';
import { getBoundInputs } from '../crawl/detect-selectors-from-node';
import isDisabled from '../events/func.is-disabled';
import { getIvyDirectives } from '../func.parse-provider-tokens-directives';

import funcGetVca from './func.get-vca';
import funcHasNativeFormField, { isNativeFormElement } from './func.has-native-form-field';

const formInputs = ['ngModel', 'formControl', 'formControlName', 'formField'];

export const isDisabledControl = (el: DebugElement): boolean => isNativeFormElement(el) && isDisabled(el.nativeElement);

const getAccessorType = (accessor: object, ivy: ReturnType<typeof getIvyDirectives>) => {
  if (ivy) {
    for (let index = ivy.node.directiveStart; index < ivy.node.directiveEnd; index += 1) {
      if (ivy.instance(index) === accessor) {
        return ivy.declaration(index);
      }
    }
  }
  return helperExtractPropertyDescriptor(Object.getPrototypeOf(accessor), 'constructor')?.value;
};

export const hasFormListener = (
  el: DebugElement,
  events: string[],
  accessor?: object,
  methodName?: string,
): boolean => {
  const found = el.listeners.some(listener => events.indexOf(listener.name) !== -1);
  if (!found || !accessor) {
    return found;
  }
  // A custom element or a synthetic NgControl can wire its callback through a template listener.
  if (!isNativeFormElement(el)) {
    return !methodName;
  }
  // A directive can also register itself directly on NgControl.
  const ivy = getIvyDirectives(el);
  const declarationType = getAccessorType(accessor, ivy);
  if (
    !methodName &&
    el.providerTokens.indexOf(coreForm.NG_VALUE_ACCESSOR) === -1 &&
    el.providerTokens.indexOf(declarationType) === -1
  ) {
    return true;
  }

  // Angular can leave the default accessor's listeners on an input after selecting a custom accessor.
  // Ivy also registers listeners from the host metadata on each base directive.
  for (
    let type = declarationType;
    typeof type === 'function' && type !== Function.prototype;
    type = ivy && Object.getPrototypeOf(type)
  ) {
    const declaration = collectDeclarations(type);
    const host =
      isNgDef(type, 'c') || isNgDef(type, 'd')
        ? resolveQueuedValue(type, 'host', (declaration.Component ?? declaration.Directive).host)
        : undefined;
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
