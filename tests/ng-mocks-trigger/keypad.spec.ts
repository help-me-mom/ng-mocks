import { MockRender, ngMocks } from 'ng-mocks';

/**
 * A physical keypad code can represent different logical keys.
 * Check digits, operators and layout-specific decimal characters while
 * keeping Clear distinct from the keypad digit.
 */
describe('ng-mocks-trigger:keypad', () => {
  it('keeps keypad five available when Clear has the same physical code', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.code.numpad5)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keydown.code.numpad5');
    expect(events[0].key).toBe('5');
    expect(events[0].code).toBe('Numpad5');
    expect(events[0].location).toBe(3);
    expect(events[0].which).toBe(101);
  });

  it('identifies the physical keypad plus key', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.code.numpadadd)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.code.numpadadd');
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('NumpadAdd');
    expect(events[0].key).toBe('+');
    expect(events[0].location).toBe(3);
    expect(events[0].which).toBe(107);
  });

  it('identifies the equals key on extended keypads', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.code.numpadequal)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.code.numpadequal');
    expect(events[0].code).toBe('NumpadEqual');
    expect(events[0].key).toBe('=');
    expect(events[0].location).toBe(3);
  });

  it('preserves a layout-specific decimal character on the keypad', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keyup.code.numpaddecimal)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keyup.code.numpaddecimal', {
      key: ',',
    });
    expect(events[0].key).toBe(',');
    expect(events[0].code).toBe('NumpadDecimal');
    expect(events[0].location).toBe(3);
    expect(events[0].which).toBe(110);
  });
});
