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
