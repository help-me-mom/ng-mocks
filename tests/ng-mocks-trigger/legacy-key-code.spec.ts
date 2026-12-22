import { Component } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-ng-mocks-trigger-legacy-key-code',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <button
      (keydown)="expanded = $event.keyCode === 13"
      (keyup)="releasedCode = $event.keyCode"
      (keyup.control.z)="undo = true"
    >
      Details
    </button>
  `,
})
class TargetComponent {
  public expanded = false;
  public releasedCode = 0;
  public undo = false;
}

/**
 * Shortcuts supplied `which` but omitted `keyCode`, so some handlers ignored Enter.
 * Check the final key after a modifier, explicit overrides and custom event names.
 */
describe('ng-mocks-trigger:legacy key code', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('opens a panel whose keydown handler checks keyCode', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;

    ngMocks.trigger('button', 'keydown.enter');
    expect(component.expanded).toBe(true);
  });

  it('gives the shortcut listener the number of the released key', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const event = ngMocks.event('keyup.control.z');

    ngMocks.trigger('button', event);
    expect(component.releasedCode).toBe(90);
    expect(component.undo).toBe(true);
  });

  it('gives a typed separator the code of its physical key', () => {
    const comma = ngMocks.event('keydown.,') as KeyboardEvent;
    expect(comma.code).toBe('Comma');
    expect(comma.keyCode).toBe(188);
    expect(comma.which).toBe(188);
    const semicolon = ngMocks.event('keyup.;') as KeyboardEvent;
    expect(semicolon.code).toBe('Semicolon');
    expect(semicolon.keyCode).toBe(186);
  });

  it('keeps keypad separators distinct from the main keyboard', () => {
    const keypad = ngMocks.event(
      'keydown.code.numpadcomma',
    ) as KeyboardEvent;
    expect(keypad.key).toBe(',');
    expect(keypad.location).toBe(3);
    expect(keypad.keyCode).toBe(108);
  });

  it('keeps an explicit zero instead of the shortcut number', () => {
    const event = ngMocks.event('keydown.enter', {
      keyCode: 0,
    }) as KeyboardEvent;

    expect(event.keyCode).toBe(0);
    expect(event.which).toBe(13);
  });

  it('keeps the keypad code when native settings only supply flags', () => {
    const event = ngMocks.event(
      'keydown.code.numpadenter',
      new KeyboardEvent('keydown', { bubbles: true }),
    ) as KeyboardEvent;

    expect(event.keyCode).toBe(13);
    expect(event.location).toBe(3);
  });

  it('uses the key code supplied by a native keyboard event', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const event = new KeyboardEvent('keydown', { key: 'Enter' });
    // Older DOM types omit keyCode from KeyboardEventInit.
    Object.defineProperty(event, 'keyCode', { value: 13 });

    ngMocks.trigger('button', 'keydown', event);
    expect(component.expanded).toBe(true);
    expect(event.target).toBeNull();
  });

  it('leaves a dotted custom event name intact', () => {
    const event = ngMocks.event('status.code.enter');
    expect(event.type).toBe('status.code.enter');
    expect('keyCode' in event).toBe(false);
  });
});
