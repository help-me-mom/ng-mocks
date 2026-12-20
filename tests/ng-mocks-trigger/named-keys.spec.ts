import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Named keys can collide with media, menu or dotted custom event names.
 * Check function keys, locks and system keys with Angular keyboard listeners
 * and preserve explicit custom names.
 */
describe('ng-mocks-trigger:named keys', () => {
  it('delivers F13 to a keydown listener and preserves dotted custom names', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.f13)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keydown.F13');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('F13');
    expect(events[0].code).toBe('F13');
    expect(events[0].which).toBe(124);
    expect(ngMocks.event('status.f13').type).toBe('status.f13');
  });

  it('delivers Control and F24 to a keyup listener', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.control.f24)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.control.f24');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('F24');
    expect(events[0].code).toBe('F24');
    expect(events[0].which).toBe(135);
    expect(events[0].ctrlKey).toBe(true);
  });

  it('delivers CapsLock to an Angular keyup listener', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.capslock)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.CapsLock');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('CapsLock');
    expect(events[0].code).toBe('CapsLock');
    expect(events[0].which).toBe(20);
  });

  it('delivers the ContextMenu key without a contextmenu event', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.contextmenu)="record($event)" (contextmenu)="record($event)" />',
      { record: (event: KeyboardEvent) => events.push(event) },
    );

    ngMocks.trigger('input', 'keydown.contextmenu');

    expect(events.length).toBe(1);
    expect(events[0].type).toBe('keydown');
    expect(events[0].key).toBe('ContextMenu');
    expect(events[0].code).toBe('ContextMenu');
    expect(events[0].which).toBe(93);
  });

  it('delivers NumLock to an Angular keydown listener', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.numlock)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keydown.NumLock');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('NumLock');
    expect(events[0].code).toBe('NumLock');
    expect(events[0].which).toBe(144);
  });

  it('delivers ScrollLock to an Angular keyup listener', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.scrolllock)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.scrolllock');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('ScrollLock');
    expect(events[0].code).toBe('ScrollLock');
    expect(events[0].which).toBe(145);
  });

  it('delivers Pause without dispatching a media event', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.pause)="record($event)" (pause)="record($event)" />',
      { record: (event: KeyboardEvent) => events.push(event) },
    );

    ngMocks.trigger('input', 'keydown.Pause');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('Pause');
    expect(events[0].code).toBe('Pause');
    expect(events[0].which).toBe(19);
    expect(ngMocks.event('playback.pause').type).toBe(
      'playback.pause',
    );
  });

  it('delivers PrintScreen to an Angular keyup listener', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.printscreen)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.PrintScreen');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('PrintScreen');
    expect(events[0].code).toBe('PrintScreen');
    expect(events[0].which).toBe(44);
    expect(ngMocks.event('status.printscreen').type).toBe(
      'status.printscreen',
    );
  });

  it('preserves dotted custom names that end in a keyboard key', () => {
    expect(ngMocks.event('status.capslock').type).toBe(
      'status.capslock',
    );
    expect(ngMocks.event('open.contextmenu').type).toBe(
      'open.contextmenu',
    );
  });
});
