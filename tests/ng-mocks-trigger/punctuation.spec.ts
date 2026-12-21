import { MockRender, ngMocks } from 'ng-mocks';

/**
 * A punctuation shortcut can use a different character on another layout.
 * Check physical slash, bracket and zoom codes while retaining supplied text.
 */
describe('ng-mocks-trigger:punctuation', () => {
  it('uses the canonical physical code for the editor comment shortcut', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<textarea (keydown.code.control.slash)="record($event)"></textarea>',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('textarea', 'keydown.code.control.slash');
    expect(events.length).toBe(1);
    expect(events[0].code).toBe('Slash');
    expect(events[0].key).toBe('/');
    expect(events[0].which).toBe(191);
    expect(events[0].ctrlKey).toBe(true);
  });

  it('preserves the layout character supplied for a physical zoom shortcut', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.code.control.equal)="record($event)" (keydown.code.control.minus)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.control.code.equal', {
      key: '+',
    });
    ngMocks.trigger('input', 'keydown.control.code.minus');
    expect(events[0].code).toBe('Equal');
    expect(events[0].key).toBe('+');
    expect(events[1].code).toBe('Minus');
    expect(events[1].key).toBe('-');
  });

  it('normalizes bracket codes for indentation commands', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<textarea (keyup.code.meta.bracketleft)="record($event)" (keyup.code.meta.bracketright)="record($event)"></textarea>',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('textarea', 'keyup.meta.code.bracketleft');
    ngMocks.trigger('textarea', 'keyup.meta.code.bracketright');
    expect(events[0].code).toBe('BracketLeft');
    expect(events[0].key).toBe('[');
    expect(events[1].code).toBe('BracketRight');
    expect(events[1].key).toBe(']');
  });
});
