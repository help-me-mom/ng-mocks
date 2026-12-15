import { Component, NgModule } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-ng-mocks-trigger-keyup',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <input
      [formControl]="control"
      (keyup)="keyupTag = $event"
      (keyup.enter)="keyupTagEnter = control.value"
      (keydown.shift.control.z)="control.setValue(null)"
      #element
    />
  `,
})
class TargetComponent {
  public readonly control = new FormControl();
  public keyupTag: any;
  public keyupTagEnter: any;
}

@NgModule({
  declarations: [TargetComponent],
  imports: [ReactiveFormsModule],
})
class TargetModule {}

// fix for jest without jasmine assertions
const assertion: any =
  typeof jasmine === 'undefined' ? expect : jasmine;

describe('ng-mocks-trigger:keyup', () => {
  beforeEach(() => MockBuilder(TargetComponent).keep(TargetModule));

  it('is able to keyup for all subscribers via ngMocks.trigger with string', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const debugElement = ngMocks.find('input');

    expect(component.keyupTagEnter).toBeUndefined();

    ngMocks.change(debugElement, '1');
    expect(component.keyupTagEnter).toBeUndefined();

    ngMocks.change(debugElement, '2');
    expect(component.keyupTagEnter).toBeUndefined();

    ngMocks.trigger(debugElement, 'keyup.enter');
    expect(component.keyupTagEnter).toEqual('2');
    expect(component.control.value).toEqual('2');

    ngMocks.trigger(debugElement, 'keydown.shift.control.z');
    expect(component.control.value).toEqual(null);

    try {
      ngMocks.trigger(debugElement, 'keydown.shift.magic.control.z');
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        'Unknown event part magic',
      );
    }
  });

  it('delivers both escape names to the same Angular shortcut', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.escape)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.esc');
    ngMocks.trigger('input', 'keyup.escape');

    expect(events.map(event => event.key)).toEqual([
      'Escape',
      'Escape',
    ]);
    expect(events[1].code).toBe('Escape');
    expect(events[1].which).toBe(27);
  });

  it('matches named keys and modifiers regardless of case', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keydown.control.enter)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keydown.Control.Enter');
    ngMocks.trigger('input', 'KeyDown.Control.Enter');

    expect(events.length).toBe(2);
    expect(events[0].ctrlKey).toBe(true);
    expect(events[0].key).toBe('Enter');
    expect(events[0].code).toBe('Enter');
  });

  it('keeps custom event names case sensitive', () => {
    MockRender('<input />');
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const names: string[] = [];
    input.addEventListener('customEvent', (event: Event) =>
      names.push(event.type),
    );
    ngMocks.trigger(input, 'customEvent.enter');
    expect(names).toEqual(['customEvent']);
  });

  it('delivers the Delete shortcut with its modifier', () => {
    const events: KeyboardEvent[] = [];
    MockRender(
      '<input (keydown.control.delete)="record($event)" />',
      {
        record: (event: KeyboardEvent) => events.push(event),
      },
    );

    ngMocks.trigger('input', 'keydown.Control.Delete');

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('Delete');
    expect(events[0].code).toBe('Delete');
    expect(events[0].which).toBe(46);
    expect(events[0].location).toBe(0);
    expect(events[0].ctrlKey).toBe(true);
  });

  it('delivers an Insert shortcut created through ngMocks.event', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.insert)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    const event = ngMocks.event('keyup.insert');
    ngMocks.trigger('input', event);

    expect(events.length).toBe(1);
    expect(events[0].key).toBe('Insert');
    expect(events[0].code).toBe('Insert');
    expect(events[0].which).toBe(45);
  });

  it('distinguishes Home and End in Angular shortcut listeners', () => {
    const keys: string[] = [];
    MockRender(
      '<input (keydown.home)="record($event.key)" (keydown.end)="record($event.key)" />',
      { record: (key: string) => keys.push(key) },
    );

    ngMocks.trigger('input', 'keydown.home');
    ngMocks.trigger('input', 'keydown.end');

    expect(keys).toEqual(['Home', 'End']);
  });

  it('distinguishes PageUp and PageDown after a modifier', () => {
    const keys: string[] = [];
    MockRender(
      '<input (keyup.shift.pageup)="record($event.code)" (keyup.shift.pagedown)="record($event.code)" />',
      { record: (key: string) => keys.push(key) },
    );

    ngMocks.trigger('input', 'keyup.shift.PageUp');
    ngMocks.trigger('input', 'keyup.shift.PageDown');

    expect(keys).toEqual(['PageUp', 'PageDown']);
  });

  it('delivers a period through the Angular dot shortcut', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<input (keyup.control.dot)="record($event)" />', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('input', 'keyup.control.dot');

    expect(events.length).toBe(1);
    expect(events[0].ctrlKey).toBe(true);
    expect(events[0].key).toBe('.');
    expect(events[0].code).toBe('Period');
    expect(events[0].which).toBe(190);
  });

  it('reports the letter key and keeps both shortcut modifiers', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;

    ngMocks.trigger('input', 'keyup.control.shift.z');
    const event = component.keyupTag;
    expect(event.ctrlKey).toBe(true);
    expect(event.shiftKey).toBe(true);
    expect(event.key).toBe('z');
    expect(event.code).toBe('KeyZ');
    expect(event.which).toBe(90);
    expect(event.location).toBe(0);
  });

  it('reports the digit key after a modifier', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;

    ngMocks.trigger('input', 'keyup.meta.5');
    const event = component.keyupTag;
    expect(event.metaKey).toBe(true);
    expect(event.key).toBe('5');
    expect(event.code).toBe('Digit5');
    expect(event.which).toBe(53);
    expect(event.location).toBe(0);
  });

  it('rejects inherited key names before dispatch', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;

    expect(() =>
      ngMocks.trigger('input', 'keyup.constructor'),
    ).toThrow(new Error('Unknown event part constructor'));
    expect(() =>
      ngMocks.trigger('input', 'keyup.shift.__proto__'),
    ).toThrow(new Error('Unknown event part __proto__'));
    expect(component.keyupTag).toBeUndefined();
  });

  it('provides correct codes', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const debugElement = ngMocks.find('input');

    ngMocks.trigger(debugElement, 'keyup.A');
    expect(component.keyupTag).toEqual(
      assertion.objectContaining({
        code: 'KeyA',
        key: 'A',
      }),
    );

    ngMocks.trigger(debugElement, 'keyup.a');
    expect(component.keyupTag).toEqual(
      assertion.objectContaining({
        code: 'KeyA',
        key: 'a',
      }),
    );

    ngMocks.trigger(debugElement, 'keyup.5');
    expect(component.keyupTag).toEqual(
      assertion.objectContaining({
        code: 'Digit5',
        key: '5',
      }),
    );

    // TODO fix one day
    ngMocks.trigger(debugElement, 'keyup.$');
    expect(component.keyupTag).toEqual(
      assertion.objectContaining({
        code: 'Unknown',
        key: '$',
      }),
    );
  });
});
