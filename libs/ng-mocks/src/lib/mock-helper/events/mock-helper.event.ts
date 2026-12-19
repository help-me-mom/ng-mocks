import coreDefineProperty from '../../common/core.define-property';
import { callNative } from '../func.read-native';
import mockHelperStub, { applyStubOverrides } from '../mock-helper.stub';

/**
 * @see https://developer.mozilla.org/de/docs/Web/Events
 */
// A bubbling error can reach the test runner's global error handler.
const preventBubble = new Set(['error', 'load', 'unload']);
// Focus, keyboard, mouse and pointer events cross a shadow boundary.
// The enter and leave notifications belong to the local target.
const composedEvents = new Set([
  'blur',
  'focus',
  'focusin',
  'focusout',
  'keydown',
  'keypress',
  'keyup',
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
// Focus changes and pointer notifications can reach a parent without allowing cancellation.
const nonCancelable = new Set([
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
  if (localEvents.has(name) || ((tag === 'AUDIO' || tag === 'VIDEO') && mediaEvents.has(name))) {
    return { bubbles: false, cancelable: false, composed: composedEvents.has(name) };
  }
  const dialog = tag === 'DIALOG' && (name === 'close' || name === 'cancel');
  const notification = target && isNotification(name, target, tag);
  // Custom events can share a name with notifications from a different element.
  const toggle = name === 'toggle' && notification;
  const invalid = name === 'invalid' && target && 'willValidate' in target;
  return {
    bubbles: !dialog && !toggle && !invalid && !preventBubble.has(name),
    cancelable: !nonCancelable.has(name) && !notification,
    composed: composedEvents.has(name) || (name === 'input' && notification),
  };
};

// istanbul ignore next
const customEvent = (event: string, params: CustomEventInit) => {
  const eventObj = document.createEvent('CustomEvent');
  eventObj.initCustomEvent(event, !!params.bubbles, !!params.cancelable, params.detail ?? null);

  return eventObj;
};

const hasEventConstructor = typeof Event === 'function';

const isNativeEvent = (source: object): boolean => {
  if (hasEventConstructor && source instanceof Event) {
    return true;
  }
  // Events from another window have their own Event prototype. Avoid reading payload getters.
  for (let proto = Object.getPrototypeOf(source); proto; proto = Object.getPrototypeOf(proto)) {
    if (Object.getOwnPropertyDescriptor(proto, Symbol.toStringTag)?.value === 'Event') {
      return true;
    }
  }
  return false;
};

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

const standardKey = (key: string, which: number, code = key) => ({ code, key, location: 0, which });

const keyMap: Record<string, ReturnType<typeof standardKey> & Partial<KeyboardEvent>> = {
  alt: {
    altKey: true,
    code: 'AltLeft',
    key: 'Alt',
    location: 1,
    which: 18,
  },
  arrowdown: standardKey('ArrowDown', 40),
  arrowleft: standardKey('ArrowLeft', 37),
  arrowright: standardKey('ArrowRight', 39),
  arrowup: standardKey('ArrowUp', 38),
  backspace: standardKey('Backspace', 8),
  control: {
    code: 'ControlLeft',
    ctrlKey: true,
    key: 'Control',
    location: 1,
    which: 17,
  },
  delete: standardKey('Delete', 46),
  dot: standardKey('.', 190, 'Period'),
  end: standardKey('End', 35),
  enter: standardKey('Enter', 13),
  esc: standardKey('Escape', 27),
  home: standardKey('Home', 36),
  insert: standardKey('Insert', 45),
  meta: {
    code: 'MetaLeft',
    key: 'Meta',
    location: 1,
    metaKey: true,
    which: 91,
  },
  pagedown: standardKey('PageDown', 34),
  pageup: standardKey('PageUp', 33),
  shift: {
    code: 'ShiftLeft',
    key: 'Shift',
    location: 1,
    shiftKey: true,
    which: 16,
  },
  space: standardKey(' ', 32, 'Space'),
  tab: standardKey('Tab', 9),
};
keyMap.escape = keyMap.esc;
for (let f = 1; f <= 12; f += 1) {
  keyMap[`f${f}`] = standardKey(`F${f}`, f + 111);
}

const getKey = (key: string) => {
  // Angular matches named shortcuts case-insensitively. A single character keeps its case.
  const name = key.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(keyMap, name)) {
    return keyMap[name];
  }
  if (key.length !== 1) {
    throw new Error(`Unknown event part ${key}`);
  }
  // The final key replaces the modifier's location and key number.
  const upper = key.toUpperCase();
  const code = /[a-z]/i.test(key) ? `Key${upper}` : /[0-9]/.test(key) ? `Digit${key}` : 'Unknown';
  return { code, key, location: 0, which: code === 'Unknown' ? 0 : upper.codePointAt(0) };
};

// Angular's code modifier matches the physical key independently of the keyboard layout.
const codes = new Map<string, ReturnType<typeof standardKey>>();
codes.set('esc', keyMap.esc);
codes.set('numpadenter', { ...keyMap.enter, code: 'NumpadEnter', location: 3 });
for (let digit = 0; digit <= 9; digit += 1) {
  codes.set('numpad' + digit, { code: 'Numpad' + digit, key: String(digit), location: 3, which: 96 + digit });
}
for (const name of Object.keys(keyMap)) {
  const { code, key, location, which } = keyMap[name];
  codes.set(code.toLowerCase(), { code, key, location, which });
  if (location === 1) {
    codes.set(name + 'right', { code: key + 'Right', key, location: 2, which });
  }
}

const getCode = (code: string) => {
  const name = code.toLowerCase();
  if (/^(key[a-z]|digit[0-9])$/.test(name)) {
    return getKey(name.slice(-1));
  }
  // The caller can supply a layout-specific key through the event payload.
  return codes.get(name) ?? standardKey('Unidentified', 0, code);
};

const applyPayload = (event: Event, payload?: string): void => {
  if (!payload) {
    return;
  }

  const parts = payload.split('.');
  const key = parts.pop()!;
  const keyData: object = {};
  let physical = false;
  for (const modifier of parts) {
    if (modifier.toLowerCase() === 'code' && (event.type === 'keydown' || event.type === 'keyup')) {
      physical = true;
    } else {
      mockHelperStub(keyData, getKey(modifier));
    }
  }
  mockHelperStub(keyData, physical ? getCode(key) : getKey(key));
  mockHelperStub(event, keyData);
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
  return Object.prototype.hasOwnProperty.call(keyMap, key);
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
    for (const key of ['button', ...modifiers] as const) {
      coreDefineProperty(event, key, source[key]);
    }
  } else if ((event.type === 'keydown' || event.type === 'keyup') && 'key' in source) {
    // Empty native defaults must not erase a shortcut supplied in the event name.
    for (const key of ['key', 'code', 'location', 'which', ...modifiers] as const) {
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
