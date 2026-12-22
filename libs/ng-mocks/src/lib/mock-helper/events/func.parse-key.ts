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
  enter: standardKey('Enter', 13),
  esc: standardKey('Escape', 27),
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
  space: standardKey(' ', 32, 'Space'),
  tab: standardKey('Tab', 9),
};

// Keep the legacy F1–F12 shortcuts on custom events. Leave other dotted names intact.
const customShortcutKeys = new Set(Object.keys(keyMap));
for (let f = 1; f <= 24; f += 1) {
  const name = `f${f}`;
  keyMap[name] = standardKey(`F${f}`, f + 111);
  if (f <= 12) {
    customShortcutKeys.add(name);
  }
}
keyMap.delete = standardKey('Delete', 46);
keyMap.dot = standardKey('.', 190, 'Period');
keyMap.end = standardKey('End', 35);
keyMap.escape = keyMap.esc;
keyMap.home = standardKey('Home', 36);
keyMap.insert = standardKey('Insert', 45);
keyMap.pagedown = standardKey('PageDown', 34);
keyMap.pageup = standardKey('PageUp', 33);
keyMap.audiovolumemute = standardKey('AudioVolumeMute', 173);
keyMap.audiovolumedown = standardKey('AudioVolumeDown', 174);
keyMap.audiovolumeup = standardKey('AudioVolumeUp', 175);
keyMap.browserback = standardKey('BrowserBack', 166);
keyMap.browserforward = standardKey('BrowserForward', 167);
keyMap.browserrefresh = standardKey('BrowserRefresh', 168);
keyMap.browserstop = standardKey('BrowserStop', 169);
keyMap.browsersearch = standardKey('BrowserSearch', 170);
keyMap.browserfavorites = standardKey('BrowserFavorites', 171);
keyMap.browserhome = standardKey('BrowserHome', 172);
keyMap.capslock = standardKey('CapsLock', 20);
keyMap.contextmenu = standardKey('ContextMenu', 93);
keyMap.help = standardKey('Help', 47);
keyMap.mediatracknext = standardKey('MediaTrackNext', 176);
keyMap.mediatrackprevious = standardKey('MediaTrackPrevious', 177);
keyMap.mediastop = standardKey('MediaStop', 178);
keyMap.mediaplaypause = standardKey('MediaPlayPause', 179);
keyMap.numlock = standardKey('NumLock', 144);
keyMap.pause = standardKey('Pause', 19);
keyMap.printscreen = standardKey('PrintScreen', 44);
keyMap.scrolllock = standardKey('ScrollLock', 145);

export const isCustomShortcutKey = (name: string, modified: boolean) =>
  modified ? Object.prototype.hasOwnProperty.call(keyMap, name) : customShortcutKeys.has(name);

export const getKey = (key: string) => {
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
const punctuation = (code: string, key: string, which: number) => {
  keyMap[key] = standardKey(key, which, code);
};
// Default US layout. A payload can override the character on other layouts.
punctuation('Semicolon', ';', 186);
punctuation('Equal', '=', 187);
punctuation('Comma', ',', 188);
punctuation('Minus', '-', 189);
punctuation('Slash', '/', 191);
punctuation('Backquote', '`', 192);
punctuation('BracketLeft', '[', 219);
punctuation('Backslash', '\\', 220);
punctuation('BracketRight', ']', 221);
punctuation('Quote', "'", 222);

const keypad = (code: string, key: string, which: number) => {
  codes.set(code.toLowerCase(), { code, key, location: 3, which });
};
keypad('NumpadEnter', 'Enter', 13);
keypad('NumpadEqual', '=', 0);
keypad('NumpadMultiply', '*', 106);
keypad('NumpadAdd', '+', 107);
keypad('NumpadComma', ',', 108);
keypad('NumpadSubtract', '-', 109);
keypad('NumpadDecimal', '.', 110);
keypad('NumpadDivide', '/', 111);
for (let digit = 0; digit <= 9; digit += 1) {
  keypad('Numpad' + digit, String(digit), 96 + digit);
}
for (const name of Object.keys(keyMap)) {
  const { code, key, location, which } = keyMap[name];
  codes.set(code.toLowerCase(), { code, key, location, which });
  if (location === 1) {
    codes.set(name + 'right', { code: key + 'Right', key, location: 2, which });
  }
}

// Alternate key values must not replace the physical keys already registered.
keyMap.altgraph = { code: 'AltRight', key: 'AltGraph', location: 2, which: 18 };
keyMap.clear = { code: 'Numpad5', key: 'Clear', location: 3, which: 12 };
keyMap.dead = standardKey('Dead', 0, 'Unknown');
keyMap.process = standardKey('Process', 229, 'Unknown');
keyMap.os = { code: 'MetaLeft', key: 'OS', location: 1, which: 91 };

export const getCode = (code: string) => {
  const name = code.toLowerCase();
  if (/^(key[a-z]|digit[0-9])$/.test(name)) {
    return getKey(name.slice(-1));
  }
  // The caller can supply a layout-specific key through the event payload.
  return codes.get(name) ?? standardKey('Unidentified', 0, code);
};
