import { MockRender, ngMocks } from 'ng-mocks';

// @see https://angular.dev/guide/templates/event-listeners#using-key-modifiers
describe('ng-mocks-trigger:key code', () => {
  it('matches the physical Shift key with the Angular code modifier', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.code.alt.shift.shiftleft)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.code.alt.shift.shiftright');
    expect(events.length).toBe(0);
    ngMocks.trigger('input', 'keydown.code.alt.shift.shiftleft');
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('ShiftLeft');
    expect(events[0].key).toBe('Shift');
    expect(events[0].location).toBe(1);
  });

  it('matches a code independently of the character on the keyboard layout', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keyup.control.code.keya)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    const event = ngMocks.event('keyup.Control.Code.KeyA', {
      key: 'q',
    });
    ngMocks.trigger('input', event);
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('KeyA');
    expect(events[0].key).toBe('q');
    expect(events[0].ctrlKey).toBe(true);
    expect(events[0].location).toBe(0);
  });

  it('keeps the physical digit code when a modifier is present', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.shift.code.digit1)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.code.shift.digit1', {
      key: '!',
    });
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('Digit1');
    expect(events[0].key).toBe('!');
  });

  it('preserves the layout character from native keyboard settings', () => {
    const keys: string[] = [];
    MockRender('<input (keyup.code.keya)="record($event.key)" />', {
      record: (key: string) => keys.push(key),
    });
    const layout = new KeyboardEvent('keyup', {
      code: 'KeyA',
      key: 'q',
    });

    ngMocks.trigger('input', 'keyup.code.keya', layout);
    ngMocks.trigger(
      'input',
      ngMocks.event('keyup.code.keya', layout),
    );
    expect(keys).toEqual(['q', 'q']);
    expect(layout.target).toBeNull();
  });

  it('keeps the shortcut when native settings only supply dispatch flags', () => {
    const keys: string[] = [];
    MockRender(
      '<input (keydown.control.code.keya)="record($event.key)" />',
      {
        record: (key: string) => keys.push(key),
      },
    );

    ngMocks.trigger(
      'input',
      'keydown.control.code.keya',
      new KeyboardEvent('keydown', { bubbles: true }),
    );
    expect(keys).toEqual(['a']);
  });

  it('passes through a layout-specific physical code', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.code.intlbackslash)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.code.IntlBackslash', {
      key: '<',
    });
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('IntlBackslash');
    expect(events[0].key).toBe('<');
  });

  it('matches both Angular spellings of the Escape code', () => {
    const codes: string[] = [];
    MockRender('<input (keyup.code.esc)="record($event)" />', {
      record: (event: KeyboardEvent) => codes.push(event.code),
    });

    ngMocks.trigger('input', 'keyup.code.esc');
    ngMocks.trigger('input', 'keyup.code.escape');
    expect(codes).toEqual(['Escape', 'Escape']);
  });

  it('uses the named key code for Enter', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.code.enter)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keydown.code.enter');
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('Enter');
  });

  it('distinguishes keypad Enter while also matching the Enter key', () => {
    const events: KeyboardEvent[] = [];
    let enters = 0;
    MockRender(
      '<input (keydown.enter)="enter()" (keydown.code.numpadenter)="record($event)" />',
      {
        enter: () => {
          enters += 1;
        },
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.code.numpadenter');
    expect(enters).toBe(1);
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('NumpadEnter');
    expect(events[0].location).toBe(3);
  });

  it('keeps keypad digits distinct from the top row', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.code.numpad1)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.code.digit1');
    expect(events.length).toBe(0);
    ngMocks.trigger('input', 'keyup.code.numpad1');
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('Numpad1');
    expect(events[0].key).toBe('1');
    expect(events[0].location).toBe(3);
  });
});
