import mockHelperStub, { applyStubOverrides } from '../mock-helper.stub';

/**
 * @see https://developer.mozilla.org/de/docs/Web/Events
 */
const preventBubble = [
  'focus',
  'blur',
  'invalid',
  'error',
  'load',
  'unload',
  'scroll',
  'toggle',
  'mouseenter',
  'mouseleave',
  'pointerenter',
  'pointerleave',
];
const dispatchFlags = ['bubbles', 'cancelable', 'composed'] as const;

// istanbul ignore next
const customEvent = (event: string, params: CustomEventInit) => {
  const eventObj = document.createEvent('CustomEvent');
  eventObj.initCustomEvent(event, !!params.bubbles, !!params.cancelable, params.detail ?? null);

  return eventObj;
};

const hasEventConstructor = typeof Event === 'function';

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

const keyMap: Record<string, object> = {
  alt: {
    altKey: true,
    code: 'AltLeft',
    key: 'Alt',
    location: 1,
    which: 18,
  },
  arrowdown: {
    code: 'ArrowDown',
    key: 'ArrowDown',
    location: 0,
    which: 40,
  },
  arrowleft: {
    code: 'ArrowLeft',
    key: 'ArrowLeft',
    location: 0,
    which: 37,
  },
  arrowright: {
    code: 'ArrowRight',
    key: 'ArrowRight',
    location: 0,
    which: 39,
  },
  arrowup: {
    code: 'ArrowUp',
    key: 'ArrowUp',
    location: 0,
    which: 38,
  },
  backspace: {
    code: 'Backspace',
    key: 'Backspace',
    location: 0,
    which: 8,
  },
  control: {
    code: 'ControlLeft',
    ctrlKey: true,
    key: 'Control',
    location: 1,
    which: 17,
  },
  dot: {
    code: 'Period',
    key: '.',
    location: 0,
    which: 190,
  },
  enter: {
    code: 'Enter',
    key: 'Enter',
    location: 0,
    which: 13,
  },
  esc: {
    code: 'Escape',
    key: 'Escape',
    location: 0,
    which: 27,
  },
  meta: {
    code: 'MetaLeft',
    key: 'Meta',
    location: 1,
    metaKey: true,
    which: 91,
  },
  shift: {
    code: 'ShiftLeft',
    key: 'Shift',
    location: 1,
    shiftKey: true,
    which: 16,
  },
  space: {
    code: 'Space',
    key: ' ',
    location: 0,
    which: 32,
  },
  tab: {
    code: 'Tab',
    key: 'Tab',
    location: 0,
    which: 9,
  },
};
keyMap.escape = keyMap.esc;
for (let f = 1; f <= 12; f += 1) {
  keyMap[`f${f}`] = {
    code: `F${f}`,
    key: `F${f}`,
    location: 0,
    which: f + 111,
  };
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

const applyPayload = (event: Event, payload?: string): void => {
  const keyData: object = {};
  for (const key of payload ? payload.split('.') : []) {
    mockHelperStub(keyData, getKey(key));
  }

  if (payload) {
    mockHelperStub(event, keyData);
  }
};

const createEvent = (event: string, init?: CustomEventInit, overrides?: EventInit, target?: HTMLElement): Event => {
  const dot = event.indexOf('.');
  const [name, eventPayload] = dot === -1 ? [event] : [event.slice(0, Math.max(0, dot)), event.slice(dot + 1)];
  const eventName = eventPayload && /^key(down|up)$/i.test(name) ? name.toLowerCase() : name;
  const options: CustomEventInit = {
    bubbles: preventBubble.indexOf(eventName) === -1,
    cancelable: true,
    detail: init?.detail,
  };
  // Dispatch uses the flags set at construction. Leave payload getters lazy.
  for (const key of dispatchFlags) {
    const value = overrides?.[key] ?? init?.[key];
    if (typeof value === 'boolean') {
      options[key] = value;
    }
  }
  const eventObj = eventCtor(eventName, options, target);
  applyPayload(eventObj, eventPayload);

  return eventObj;
};

export default (
  event: string | Event,
  init?: EventInit,
  overrides?: Partial<UIEvent | KeyboardEvent | MouseEvent | TouchEvent | Event>,
  target?: HTMLElement,
): Event => {
  const eventObj = typeof event === 'string' ? createEvent(event, init, overrides, target) : event;
  if (init && !(hasEventConstructor && init instanceof Event)) {
    // Native construction already consumed the flags and detail. Preserve lazy payload properties.
    applyStubOverrides(eventObj, init, [...dispatchFlags, 'detail']);
  }
  if (overrides) {
    // Do not shadow the native flags with a second read of a payload getter.
    applyStubOverrides(eventObj, overrides, dispatchFlags);
  }

  return eventObj;
};
