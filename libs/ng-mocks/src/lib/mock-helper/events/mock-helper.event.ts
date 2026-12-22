import coreDefineProperty from '../../common/core.define-property';
import { getNativePrototype } from '../../common/core.helpers';
import { callNative, isForm } from '../func.read-native';
import mockHelperStub, { applyStubOverrides } from '../mock-helper.stub';

import { getCode, getKey, isCustomShortcutKey } from './func.parse-key';

/**
 * @see https://developer.mozilla.org/de/docs/Web/Events
 */
// A bubbling error can reach the test runner's global error handler.
const preventBubble = new Set(['error', 'load', 'unload']);
// User interactions cross a shadow boundary.
// The enter and leave notifications belong to the local target.
const composedEvents = new Set([
  'blur',
  'focus',
  'focusin',
  'focusout',
  'keydown',
  'keypress',
  'keyup',
  'copy',
  'cut',
  'paste',
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
  'dragstart',
  'drag',
  'dragenter',
  'dragleave',
  'dragover',
  'drop',
  'dragend',
  'auxclick',
  'click',
  'contextmenu',
  'dblclick',
  'mousedown',
  'mousemove',
  'mouseout',
  'mouseover',
  'mouseup',
  'wheel',
  'pointercancel',
  'pointerdown',
  'pointermove',
  'pointerout',
  'pointerover',
  'pointerrawupdate',
  'pointerup',
  'gotpointercapture',
  'lostpointercapture',
]);
const localEvents = new Set([
  'focus',
  'blur',
  'mouseenter',
  'mouseleave',
  'pointerenter',
  'pointerleave',
  'scroll',
  'scrollend',
]);
const resourceElements = new Set(['EMBED', 'IFRAME', 'IMG', 'LINK', 'OBJECT', 'SCRIPT', 'STYLE', 'TRACK']);
const editingEvents = new Set(['beforeinput', 'compositionstart', 'compositionupdate', 'compositionend']);
// Some notifications can reach a parent without allowing cancellation.
const nonCancelable = new Set([
  'animationstart',
  'animationiteration',
  'animationend',
  'animationcancel',
  'transitionrun',
  'transitionstart',
  'transitionend',
  'transitioncancel',
  'touchcancel',
  'dragleave',
  'dragend',
  'focusin',
  'focusout',
  'pointercancel',
  'pointerrawupdate',
  'gotpointercapture',
  'lostpointercapture',
]);
// https://html.spec.whatwg.org/multipage/media.html#mediaevents
const mediaEvents = new Set([
  'abort',
  'canplay',
  'canplaythrough',
  'durationchange',
  'emptied',
  'ended',
  'error',
  'loadeddata',
  'loadedmetadata',
  'loadstart',
  'pause',
  'play',
  'playing',
  'progress',
  'ratechange',
  'seeked',
  'seeking',
  'stalled',
  'suspend',
  'timeupdate',
  'volumechange',
  'waiting',
]);
const dispatchFlags = ['bubbles', 'cancelable', 'composed'] as const;

const isEditable = (target: HTMLElement): boolean => {
  const editable = callNative(target, 'getAttribute', 'contenteditable')?.toLowerCase();
  return editable === '' || editable === 'true' || editable === 'plaintext-only';
};

// Only apply native cancellation rules to elements that send these notifications.
const isNotification = (name: string, target: HTMLElement, tag: string): boolean => {
  switch (name) {
    case 'cancel': {
      return tag === 'INPUT' && (target as HTMLInputElement).type === 'file';
    }
    case 'change':
    case 'input': {
      return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (name === 'input' && isEditable(target));
    }
    case 'close': {
      return tag === 'DIALOG';
    }
    case 'formdata': {
      return isForm(target);
    }
    case 'slotchange': {
      return tag === 'SLOT';
    }
    case 'select':
    case 'selectionchange': {
      // Only inputs that support select() can send a text selection notification.
      return (
        tag === 'TEXTAREA' ||
        (tag === 'INPUT' &&
          !/^(?:hidden|range|checkbox|radio|submit|image|reset|button)$/.test((target as HTMLInputElement).type))
      );
    }
    case 'toggle': {
      return tag === 'DIALOG' || tag === 'DETAILS' || callNative(target, 'hasAttribute', 'popover');
    }
    case 'error':
    case 'load': {
      return resourceElements.has(tag) || (tag === 'INPUT' && (target as HTMLInputElement).type === 'image');
    }
    default: {
      return false;
    }
  }
};

const eventDefaults = (name: string, target?: HTMLElement): CustomEventInit => {
  const tag = target ? target.tagName : '';
  if (
    localEvents.has(name) ||
    ((tag === 'AUDIO' || tag === 'VIDEO') && mediaEvents.has(name)) ||
    (tag === 'VIDEO' && name === 'resize') ||
    (tag === 'TRACK' && name === 'cuechange')
  ) {
    return { bubbles: false, cancelable: false, composed: composedEvents.has(name) };
  }
  if (name === 'beforetoggle' && target && (tag === 'DIALOG' || callNative(target, 'hasAttribute', 'popover'))) {
    // Only an opening transition can be canceled.
    const open =
      (tag === 'DIALOG' && callNative(target, 'hasAttribute', 'open')) ||
      ('showPopover' in target && callNative(target, 'matches', ':popover-open'));
    return { bubbles: false, cancelable: !open };
  }
  const dialog = tag === 'DIALOG' && (name === 'close' || name === 'cancel');
  const notification = target && isNotification(name, target, tag);
  const editing = target && editingEvents.has(name) && (tag === 'INPUT' || tag === 'TEXTAREA' || isEditable(target));
  // Custom events can share a name with notifications from a different element.
  const toggle = name === 'toggle' && notification;
  const invalid = name === 'invalid' && target && 'willValidate' in target;
  return {
    bubbles: !dialog && !toggle && !invalid && !preventBubble.has(name),
    cancelable:
      !nonCancelable.has(name) &&
      !notification &&
      !(editing && (name === 'compositionupdate' || name === 'compositionend')),
    composed: composedEvents.has(name) || editing || (name === 'input' && notification),
  };
};

// istanbul ignore next
const customEvent = (event: string, params: CustomEventInit) => {
  const eventObj = document.createEvent('CustomEvent');
  eventObj.initCustomEvent(event, !!params.bubbles, !!params.cancelable, params.detail ?? null);

  return eventObj;
};

const hasEventConstructor = typeof Event === 'function';

const isNativeEvent = (source: object): boolean =>
  (hasEventConstructor && source instanceof Event) || !!getNativePrototype(source, 'Event');

const activatesControl = (target: HTMLElement): boolean => {
  // Label and summary content can activate the parent. Interactive descendants handle their own clicks.
  const element =
    typeof target.closest === 'function'
      ? target.closest('input, label, summary, a[href], button, select, textarea')
      : target;
  if (element?.tagName === 'SUMMARY') {
    return true;
  }
  if (element?.tagName === 'LABEL') {
    // The browser forwards clicks to any associated control, including ordinary text inputs.
    return !!(element as HTMLLabelElement).control;
  }
  const control: (Element & { type?: string; form?: HTMLFormElement | null }) | null = element;
  if (control?.tagName === 'INPUT' && (control.type === 'checkbox' || control.type === 'radio')) {
    return true;
  }
  // Popovers and commands can be activated outside a form.
  if (control?.tagName === 'BUTTON' && (control.hasAttribute('commandfor') || control.hasAttribute('popovertarget'))) {
    return true;
  }
  if (control?.tagName === 'INPUT' && control.type === 'button' && control.hasAttribute('popovertarget')) {
    return true;
  }

  return !!control?.form && (control.type === 'submit' || control.type === 'image' || control.type === 'reset');
};

const eventCtor = (event: string, init: CustomEventInit, target?: HTMLElement): Event => {
  // Let the browser run the default action unless the click is canceled.
  if (event === 'click' && target && activatesControl(target)) {
    if (typeof MouseEvent === 'function') {
      return new MouseEvent(event, init);
    }
    const click = document.createEvent('MouseEvents');
    click.initEvent(event, !!init.bubbles, !!init.cancelable);
    return click;
  }

  return hasEventConstructor ? new CustomEvent(event, init) : /* istanbul ignore next */ customEvent(event, init);
};

const applyPayload = (event: Event, payload?: string): void => {
  if (!payload) {
    return;
  }

  const parts = payload.split('.');
  const key = parts.pop()!;
  const keyData: object = {};
  const keyboard = event.type === 'keydown' || event.type === 'keyup';
  let physical = false;
  for (const modifier of parts) {
    if (keyboard && modifier.toLowerCase() === 'code') {
      physical = true;
    } else {
      mockHelperStub(keyData, getKey(modifier));
    }
  }
  const finalKey = physical ? getCode(key) : getKey(key);
  mockHelperStub(keyData, finalKey);
  mockHelperStub(event, keyData);
  // Angular Material reads keyCode when it handles keyboard shortcuts.
  if (keyboard) {
    coreDefineProperty(event, 'keyCode', finalKey.which);
  }
};

const isShortcut = (event: string, dot: number, init?: CustomEventInit, overrides?: EventInit) => {
  if (/^key(down|up|press)\./i.test(event)) {
    return true;
  }
  // Keep the single-letter shortcut unless custom event data identifies a literal name.
  const parts = event
    .slice(dot + 1)
    .toLowerCase()
    .split('.');
  const key = parts.pop()!;
  for (const modifier of parts) {
    if (!/^(alt|control|meta|shift)$/.test(modifier)) {
      return false;
    }
  }
  if (key.length === 1) {
    return parts.length > 0 || !((init && 'detail' in init) || (overrides && 'detail' in overrides));
  }
  return isCustomShortcutKey(key, parts.length > 0);
};

const createEvent = (event: string, init?: CustomEventInit, overrides?: EventInit, target?: HTMLElement): Event => {
  const dot = event.indexOf('.');
  const shortcut = dot !== -1 && isShortcut(event, dot, init, overrides);
  const [name, eventPayload] = shortcut ? [event.slice(0, Math.max(0, dot)), event.slice(dot + 1)] : [event];
  const eventName = eventPayload && /^key(down|up)$/i.test(name) ? name.toLowerCase() : name;
  const options = eventDefaults(eventName, target);
  options.detail = init?.detail;
  // Dispatch uses the flags set at construction. Leave payload getters lazy.
  for (const key of dispatchFlags) {
    const value = overrides?.[key] ?? init?.[key];
    if (typeof value === 'boolean') {
      options[key] = value;
    }
  }
  const eventObj = eventCtor(eventName, options, target);
  // RouterLink only follows unmodified primary clicks.
  if (eventName === 'click' && !('button' in eventObj)) {
    coreDefineProperty(eventObj, 'button', 0);
  }
  applyPayload(eventObj, eventPayload);

  return eventObj;
};

const modifiers = ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const;

// Read native getters on their original event. Only copy fields used to match the action.
const applyNativeSettings = (event: Event, source: Partial<MouseEvent | KeyboardEvent>): void => {
  if (event.type === 'click' && 'button' in source) {
    coreDefineProperty(event, 'button', source.button);
    for (const key of modifiers) {
      // The native defaults must not cancel a modifier in the click shortcut.
      const value = source[key];
      if (value || !(key in event)) {
        coreDefineProperty(event, key, value);
      }
    }
  } else if ((event.type === 'keydown' || event.type === 'keyup') && 'key' in source) {
    // Empty native defaults must not erase a shortcut supplied in the event name.
    for (const key of ['key', 'code', 'location', 'which', 'keyCode', ...modifiers] as const) {
      const value = source[key];
      if (value) {
        coreDefineProperty(event, key, value);
      }
    }
  }
};

export default (
  event: string | Event,
  init?: EventInit,
  overrides?: Partial<UIEvent | KeyboardEvent | MouseEvent | TouchEvent | Event>,
  target?: HTMLElement,
): Event => {
  const nativeOverride = overrides && isNativeEvent(overrides);
  // Read native detail on its own event. Ordinary override getters stay lazy.
  const settings = nativeOverride && 'detail' in overrides ? overrides : init;
  const eventObj = typeof event === 'string' ? createEvent(event, settings, overrides, target) : event;
  if (init && !isNativeEvent(init)) {
    // Native construction already consumed the flags and detail. Preserve lazy payload properties.
    applyStubOverrides(eventObj, init, [...dispatchFlags, 'detail']);
  } else if (init && typeof event === 'string') {
    applyNativeSettings(eventObj, init);
  }
  if (overrides && !nativeOverride) {
    // Do not shadow the native flags with a second read of a payload getter.
    applyStubOverrides(eventObj, overrides, dispatchFlags);
  } else if (overrides && typeof event === 'string') {
    applyNativeSettings(eventObj, overrides);
  }

  return eventObj;
};
