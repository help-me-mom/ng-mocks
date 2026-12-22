import { DebugElement, NgZone } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';
import coreForm from '../../common/core.form';
import helperDefinePropertyDescriptor from '../../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import mockHelperTrigger from '../events/mock-helper.trigger';
import mockHelperStubMember from '../mock-helper.stub-member';

import { isDisabledControl } from './func.is-native-control';

const setNativeNumber = (element: any, value: number): boolean => {
  // Older DOM test environments do not implement numeric input accessors.
  if (typeof element.valueAsNumber !== 'number') {
    return false;
  }
  element.valueAsNumber = value;

  return true;
};

const stringInputs = ['text', 'search', 'tel', 'password', 'email', 'url', 'color'];

const setNativeValue = (element: any, value: any, valueAccessor?: any): boolean => {
  if (element.tagName === 'SELECT') {
    if (valueAccessor instanceof coreForm.SelectControlValueAccessor) {
      valueAccessor.writeValue(value);
      return true;
    }
    if (element.multiple && Array.isArray(value)) {
      if (valueAccessor instanceof coreForm.SelectMultipleControlValueAccessor) {
        // Angular maps model values to encoded option values, including ngValue and compareWith.
        valueAccessor.writeValue(value);
      } else {
        const selected = new Set(value);
        for (const option of element.options) {
          option.selected = selected.has(option.value);
        }
      }

      return true;
    }
    element.value = value;

    // Update selection state while retaining raw event values for unmatched or coerced options.
    return element.value === value;
  }
  if (element.tagName !== 'INPUT') {
    return false;
  }

  switch (element.type) {
    case 'radio': {
      if (typeof value !== 'boolean') {
        // Preserve the legacy raw-value event path for nonboolean arguments.
        return false;
      }
      element.checked = value;
      return true;
    }
    case 'checkbox': {
      // Keep the original DOM coercion for nonboolean arguments.
      element.checked = value;
      return true;
    }
    case 'number':
    case 'range':
    case 'datetime-local': {
      if (typeof value === 'number') {
        return setNativeNumber(element, value);
      }
      element.value = value ?? '';
      return true;
    }
    case 'date':
    case 'month':
    case 'time':
    case 'week': {
      if (value instanceof Date || value === null) {
        if (element.valueAsDate === undefined) {
          return false;
        }
        element.valueAsDate = value;
      } else if (typeof value === 'number') {
        return setNativeNumber(element, value);
      } else {
        element.value = value;
      }
      return true;
    }
    default: {
      return false;
    }
  }
};

// An unmatched string can start with the ID of an unrelated ngValue option.
// Leave the native setter available to input listeners. Decode their selection
// normally and use the raw model value only when the select remains empty.
const triggerInputAndChange = (
  el: DebugElement,
  accessor: { _getOptionValue?: (value: string) => unknown },
  raw: unknown,
): void => {
  if (!(accessor instanceof coreForm.SelectControlValueAccessor)) {
    mockHelperTrigger(el, 'input');
    mockHelperTrigger(el, 'change');
    return;
  }
  // Keep the edit and its commit together. Angular can queue another select
  // write after rendering the options.
  el.injector.get(NgZone).run(() => {
    const unmatched = typeof raw === 'string' && el.nativeElement.selectedIndex === -1;
    mockHelperTrigger(el, 'input');
    if (!unmatched) {
      mockHelperTrigger(el, 'change');
      return;
    }
    const key = '_getOptionValue';
    const original = Object.getOwnPropertyDescriptor(accessor, key);
    const decode = accessor[key];
    coreDefineProperty(accessor, key, (value: string) =>
      el.nativeElement.selectedIndex === -1 ? raw : decode!.call(accessor, value),
    );
    try {
      mockHelperTrigger(el, 'change');
    } finally {
      if (original) {
        Object.defineProperty(accessor, key, original);
      } else {
        delete accessor[key];
      }
    }
  });
};

// Older DOM proxies reject writes to own accessors on a select. Use a temporary
// prototype for this element only. The first edit restores the native setter.
const exposeSelectValue = (element: HTMLSelectElement, raw: unknown) => {
  const prototype = Object.getPrototypeOf(element);
  const temporary = Object.create(prototype);
  const restore = () => Object.setPrototypeOf(element, prototype);
  const index = element.selectedIndex;
  helperDefinePropertyDescriptor(temporary, 'value', {
    get: () => {
      if (element.selectedIndex === index) {
        return raw;
      }
      restore();
      return element.value;
    },
    set: (value: string) => {
      restore();
      element.value = value;
    },
  });
  Object.setPrototypeOf(element, temporary);
  return restore;
};

const inheritedSetter = (element: HTMLElement) =>
  helperExtractPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;

const restoreValue = (element: any, descriptor?: PropertyDescriptor): void => {
  if (descriptor) {
    const updatedValue = element.value;
    helperDefinePropertyDescriptor(element, 'value', descriptor);
    element.value = updatedValue;
  } else if (element.tagName === 'INPUT' ? element.type !== 'file' : inheritedSetter(element)) {
    // File inputs keep their synthetic value because their native setter rejects nonempty strings.
    // Let later writes reach the inherited setter on native and custom elements.
    const updatedValue = element.value;
    delete element.value;
    element.value = updatedValue;
  }
};

const exposeValue = (element: any, value: unknown, descriptor?: PropertyDescriptor) => {
  if (element.tagName === 'SELECT' && !descriptor) {
    return exposeSelectValue(element, value);
  }
  // Text and custom controls historically receive the original value, including numbers.
  mockHelperStubMember(element, 'value', value);
  return () => restoreValue(element, descriptor);
};

const usesNativeSetter = (element: HTMLElement, value: unknown) => {
  if (element.tagName.indexOf('-') !== -1) {
    // A custom element can define its value setter on each instance.
    return !!helperExtractPropertyDescriptor(element, 'value')?.set;
  }
  return (
    typeof value === 'string' &&
    !Object.prototype.hasOwnProperty.call(element, 'value') &&
    (element.tagName === 'TEXTAREA' ||
      (element.tagName === 'INPUT' && stringInputs.indexOf((element as HTMLInputElement).type) !== -1))
  );
};

export default (el: DebugElement, value: any, valueAccessor?: any, change?: (current: unknown) => void): void => {
  const element = el.nativeElement;
  if (!element && change) {
    change(value);
    return;
  }
  mockHelperTrigger(el, 'focus');
  // A focus listener can disable the control before the first input event.
  if (isDisabledControl(el, valueAccessor)) {
    return;
  }
  // Both mock bindings and native input listeners need the value returned by the control.
  const nativeSetter = usesNativeSetter(element, value);
  if (nativeSetter) {
    element.value = value;
  }
  change?.(nativeSetter ? element.value : value);
  const descriptor = Object.getOwnPropertyDescriptor(element, 'value');
  const nativeValue = nativeSetter || setNativeValue(element, value, valueAccessor);
  const restore = nativeValue ? undefined : exposeValue(element, value, descriptor);
  let restored = false;
  try {
    // Unchecking with false must not emit a radio selection; legacy value calls still emit their events.
    if (element.tagName !== 'INPUT' || element.type !== 'radio' || value !== false) {
      triggerInputAndChange(el, valueAccessor, value);
    }
    if (restore && descriptor) {
      // Existing accessors were restored before blur; new raw values remain visible through blur.
      restored = true;
      restore();
    }
    mockHelperTrigger(el, 'blur');
  } finally {
    if (!restored) {
      restore?.();
    }
  }
};
