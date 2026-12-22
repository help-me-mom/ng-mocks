import { DebugElement } from '@angular/core';

import coreForm from '../../common/core.form';
import funcIsMock from '../../common/func.is-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import { hasEventProperty } from '../../common/ng-mocks-form-events';
import {
  formEvents,
  hasRendererListener,
  isLockedRegistration,
  isRendererEvent,
} from '../../common/ng-mocks-form-listeners';
import { resolveQueuedValue } from '../../common/ng-mocks-override-queue';
import { getInstanceConstructor } from '../../mock-service/helper.extract-property-descriptor';
import collectDeclarations from '../../resolve/collect-declarations';
import { getBoundInputs } from '../crawl/detect-selectors-from-node';
import isDisabled from '../events/func.is-disabled';
import { getIvyDirectives } from '../func.parse-provider-tokens-directives';

import funcGetVca, { getMockAccessor, getNgControl, getNgModel } from './func.get-vca';
import funcHasNativeFormField, { isNativeFormElement } from './func.has-native-form-field';

const formInputs = ['ngModel', 'formControl', 'formControlName', 'formField'];

// A custom accessor can disable an inner editor without changing its host.
export const isDisabledControl = (el: DebugElement, accessor?: unknown): boolean => {
  if (el.nativeElement && isDisabled(el.nativeElement)) {
    return true;
  }
  // With mocked form directives, the selected binding supplies its own state.
  if (coreForm && accessor instanceof coreForm.AbstractControl) {
    return accessor.disabled;
  }
  const control = getNgControl(el);
  if (control && control.disabled === true) {
    return true;
  }
  // Mocked NgModel emits changes, but touch still uses focus and blur.
  const model = getNgModel(el);
  const disabled: unknown = funcIsMock(model) && model.isDisabled;
  return disabled === '' || (!!disabled && disabled !== 'false');
};

const getAccessorType = (accessor: object, ivy: ReturnType<typeof getIvyDirectives>) => {
  if (ivy) {
    for (let index = ivy.node.directiveStart; index < ivy.node.directiveEnd; index += 1) {
      if (ivy.instance(index) === accessor) {
        return ivy.declaration(index);
      }
    }
  }
  return getInstanceConstructor(accessor);
};

export const exposesCallback = (accessor: object, callbacks: string[]) => {
  for (const name of callbacks) {
    if (name in accessor) {
      return true;
    }
  }
  return false;
};

const hasAccessorListener = (el: DebugElement, accessor: object, events: string[], callbacks: string[]) => {
  if (hasRendererListener(accessor, el.nativeElement, events)) {
    return true;
  }
  // Browsers can install an event property without calling addEventListener.
  for (const name of events) {
    if (el.nativeElement && hasEventProperty(el.nativeElement, name, accessor)) {
      return true;
    }
  }
  // A custom control can call a registration or write field during setup.
  // Its renderer listener stays on the control because the field cannot safely be wrapped.
  const key = events === formEvents.registerOnChange ? 'registerOnChange' : 'registerOnTouched';
  // A deferred setup may not have been observable. Prefer a known callback in that case.
  if (isLockedRegistration(accessor, key)) {
    return hasRendererListener(accessor, el.nativeElement, events, true) ?? !exposesCallback(accessor, callbacks);
  }
  for (const method of [key, 'writeValue', 'setDisabledState']) {
    if (typeof Object.getOwnPropertyDescriptor(accessor, method)?.value === 'function') {
      return hasRendererListener(getNgControl(el), el.nativeElement, events);
    }
  }
  return false;
};

export const hasFormListener = (
  el: DebugElement,
  events: string[],
  accessor?: object,
  methodName?: string,
  callbacks: string[] = [],
): boolean => {
  // Angular rejects DOM listener queries on an ng-container.
  if (accessor && !el.nativeElement) {
    return false;
  }
  if (accessor && !methodName && hasAccessorListener(el, accessor, events, callbacks)) {
    return true;
  }
  const found = el.listeners.some(listener => events.indexOf(listener.name) !== -1 && !isRendererEvent(listener));
  if (!found || !accessor) {
    return found;
  }
  // Keep DOM dispatch when a custom control exposes no known callback.
  if (!methodName && !isNativeFormElement(el) && !exposesCallback(accessor, callbacks)) {
    return true;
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

  return !!getMockAccessor(accessor) || funcHasNativeFormField(el);
};
