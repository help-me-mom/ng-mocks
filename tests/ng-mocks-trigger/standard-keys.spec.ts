import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Browser, media and input-method keys can be mistaken for custom events.
 * Check logical names and modifier state while preserving physical codes
 * and unrelated event names.
 */
describe('ng-mocks-trigger:standard keys', () => {
  it('distinguishes Clear from the physical keypad digit', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.clear)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger(
      'input',
      new KeyboardEvent('keydown', {
        key: 'Clear',
        code: 'Numpad5',
        location: 3,
      }),
    );
    expect(events.length).toBe(1);
    ngMocks.trigger('input', 'keydown.clear');
    expect(events.length).toBe(2);
    expect(events[1].key).toBe(events[0].key);
    expect(events[1].code).toBe(events[0].code);
    expect(events[1].location).toBe(events[0].location);
    expect(events[1].which).toBe(12);
    expect(ngMocks.event('status.clear').type).toBe('status.clear');
  });

  it('delivers Help to a contextual help handler', () => {
    const keys: string[] = [];
    MockRender('<input (keyup.help)="record($event.key)" />', {
      record: (key: string) => keys.push(key),
    });

    ngMocks.trigger('input', 'keyup.Help');
    expect(keys).toEqual(['Help']);
  });

  it('delivers AltGraph without pressing the Alt modifier', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.altgraph)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keydown.AltGraph');
    expect(events.length).toBe(1);
    expect(events[0].key).toBe('AltGraph');
    expect(ngMocks.event('status.altgraph').type).toBe(
      'status.altgraph',
    );
  });

  it('delivers the Process key to a handler for input method editors', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.process)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger(
      'input',
      new KeyboardEvent('keydown', { key: 'Process' }),
    );
    expect(events.length).toBe(1);
    ngMocks.trigger('input', 'keydown.Process');
    expect(events.length).toBe(2);
    expect(events[1].key).toBe(events[0].key);
    expect(events[1].which).toBe(229);
    expect(ngMocks.event('status.process').type).toBe(
      'status.process',
    );
  });

  it('delivers browser history keys and preserves custom events', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.browserback)="record($event)" (keydown.browserforward)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.browserback');
    ngMocks.trigger('input', 'keydown.BrowserForward');
    expect(events.length).toBe(2);
    expect(events[0].key).toBe('BrowserBack');
    expect(events[0].code).toBe('BrowserBack');
    expect(events[0].which).toBe(166);
    expect(events[1].key).toBe('BrowserForward');
    expect(events[1].code).toBe('BrowserForward');
    expect(events[1].which).toBe(167);
    expect(ngMocks.event('status.browserback').type).toBe(
      'status.browserback',
    );
  });

  it('delivers the browser toolbar keys to shortcut handlers', () => {
    const keys: string[] = [];
    MockRender(
      '<input (keyup.browserrefresh)="record($event.key)" (keyup.browserstop)="record($event.key)" ' +
        '(keyup.browsersearch)="record($event.key)" (keyup.browserfavorites)="record($event.key)" (keyup.browserhome)="record($event.key)" />',
      { record: (key: string) => keys.push(key) },
    );

    ngMocks.trigger('input', 'keyup.BrowserRefresh');
    ngMocks.trigger('input', 'keyup.BrowserStop');
    ngMocks.trigger('input', 'keyup.BrowserSearch');
    ngMocks.trigger('input', 'keyup.BrowserFavorites');
    ngMocks.trigger('input', 'keyup.BrowserHome');
    expect(keys).toEqual([
      'BrowserRefresh',
      'BrowserStop',
      'BrowserSearch',
      'BrowserFavorites',
      'BrowserHome',
    ]);
  });

  it('delivers the dead key used to enter an accent', () => {
    const keys: string[] = [];
    MockRender('<input (keydown.dead)="record($event.key)" />', {
      record: (key: string) => keys.push(key),
    });

    ngMocks.trigger('input', 'keydown.dead');
    expect(keys).toEqual(['Dead']);
  });

  it('delivers the media play and pause key to a keyup handler', () => {
    const keys: string[] = [];
    MockRender(
      '<button (keyup.mediaplaypause)="record($event.key)">Play</button>',
      {
        record: (key: string) => keys.push(key),
      },
    );

    ngMocks.trigger('button', 'keyup.mediaplaypause');
    expect(keys).toEqual(['MediaPlayPause']);
  });

  it('delivers the previous, next and stop controls to the media handlers', () => {
    const keys: string[] = [];
    MockRender(
      '<button (keyup.mediatrackprevious)="record($event.key)" (keyup.mediatracknext)="record($event.key)" (keyup.mediastop)="record($event.key)">Player</button>',
      { record: (key: string) => keys.push(key) },
    );

    ngMocks.trigger('button', 'keyup.MediaTrackNext');
    ngMocks.trigger('button', 'keyup.MediaTrackPrevious');
    ngMocks.trigger('button', 'keyup.MediaStop');
    expect(keys).toEqual([
      'MediaTrackNext',
      'MediaTrackPrevious',
      'MediaStop',
    ]);
  });

  it('distinguishes volume controls on the keyboard from custom event names', () => {
    const keys: string[] = [];
    MockRender(
      '<button (keydown.audiovolumeup)="record($event.key)" (keydown.audiovolumedown)="record($event.key)" (keydown.audiovolumemute)="record($event.key)">Volume</button>',
      { record: (key: string) => keys.push(key) },
    );

    ngMocks.trigger('button', 'keydown.AudioVolumeUp');
    ngMocks.trigger('button', 'keydown.AudioVolumeDown');
    ngMocks.trigger('button', 'keydown.AudioVolumeMute');
    expect(keys).toEqual([
      'AudioVolumeUp',
      'AudioVolumeDown',
      'AudioVolumeMute',
    ]);
    expect(ngMocks.event('audio.audiovolumemute').type).toBe(
      'audio.audiovolumemute',
    );
  });

  it('matches the legacy OS key used by Angular', () => {
    const keys: string[] = [];
    MockRender('<input (keydown.os)="record($event.key)" />', {
      record: (key: string) => keys.push(key),
    });

    ngMocks.trigger('input', 'keydown.OS');
    expect(keys).toEqual(['OS']);
  });
});
