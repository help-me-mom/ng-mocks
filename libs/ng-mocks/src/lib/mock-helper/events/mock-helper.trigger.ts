import { DebugNodeSelector } from '../../common/core.types';
import { finishNativeDispatch } from '../../common/ng-mocks-form-native';
import mockHelperFind from '../find/mock-helper.find';
import isHtmlElement from '../format/is-html-element';
import funcGetLastFixture from '../func.get-last-fixture';
import { callNative } from '../func.read-native';

import isDisabled from './func.is-disabled';
import mockHelperEvent from './mock-helper.event';

export default (
  selector: HTMLElement | DebugNodeSelector,
  eventName: string | UIEvent | KeyboardEvent | MouseEvent | TouchEvent | Event,
  payload?: Partial<UIEvent | KeyboardEvent | MouseEvent | TouchEvent | Event>,
) => {
  const nativeElement: HTMLElement | undefined = isHtmlElement(selector)
    ? selector
    : mockHelperFind(funcGetLastFixture(), selector, undefined)?.nativeElement;

  if (!nativeElement) {
    throw new Error(
      `Cannot trigger ${typeof eventName === 'string' ? eventName : eventName.type} event undefined element`,
    );
  }

  // nothing to emit on disabled elements
  if (isDisabled(nativeElement)) {
    return;
  }

  // Native dispatch updates the target each time the same event is sent.
  const event = mockHelperEvent(eventName, undefined, payload, nativeElement);
  callNative(nativeElement, 'dispatchEvent', event);
  finishNativeDispatch();
};
