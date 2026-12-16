import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-ng-mocks-change-native',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <input id="checkbox" type="checkbox" [formControl]="enabled" />
    <input id="number" type="number" [formControl]="amount" />
    <select [formControl]="choice">
      <option value="first">First</option>
      <option value="second">Second</option>
    </select>
    <input id="text" [formControl]="text" />
  `,
})
class TargetComponent {
  public readonly enabled = new FormControl(false);
  public readonly amount = new FormControl(1);
  public readonly choice = new FormControl('first');
  public readonly text = new FormControl('initial');
}

@NgModule({
  declarations: [TargetComponent],
  exports: [TargetComponent],
  imports: [ReactiveFormsModule],
})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14909
describe('ng-mocks-change:native', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ imports: [TargetModule] }),
  );

  it('keeps a checkbox in sync while its fieldset is disabled', () => {
    MockRender(`
      <fieldset disabled>
        <target-ng-mocks-change-native></target-ng-mocks-change-native>
      </fieldset>
    `);
    const control =
      ngMocks.find(TargetComponent).componentInstance.enabled;
    const checkbox =
      ngMocks.find<HTMLInputElement>('#checkbox').nativeElement;
    // The disabled property only reflects the checkbox's own attribute.
    expect(checkbox.disabled).toBe(false);

    ngMocks.change('#checkbox', true);
    expect(checkbox.checked).toBe(false);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);

    ngMocks.find<HTMLFieldSetElement>(
      'fieldset',
    ).nativeElement.disabled = false;
    ngMocks.change('#checkbox', true);
    expect(checkbox.checked).toBe(true);
    expect(control.value).toBe(true);
  });

  it('keeps a disabled checkbox in sync with its control', () => {
    const fixture = MockRender(TargetComponent);
    const control = fixture.point.componentInstance.enabled;
    control.disable();
    fixture.detectChanges();
    const checkbox =
      ngMocks.find<HTMLInputElement>('#checkbox').nativeElement;
    expect(checkbox.disabled).toBe(true);

    ngMocks.change('#checkbox', true);
    expect(checkbox.checked).toBe(false);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);

    control.enable();
    fixture.detectChanges();
    ngMocks.change('#checkbox', true);
    expect(checkbox.checked).toBe(true);
    expect(control.value).toBe(true);
  });

  it('leaves the checkbox unchanged when focus disables it', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.enabled;
    const checkbox =
      ngMocks.find<HTMLInputElement>('#checkbox').nativeElement;
    checkbox.addEventListener('focus', () => control.disable());

    ngMocks.change('#checkbox', true);
    expect(checkbox.disabled).toBe(true);
    expect(checkbox.checked).toBe(false);
    expect(control.value).toBe(false);
  });

  it('keeps form edits non-cancelable through focus, input, change and blur', () => {
    const fixture = MockRender(TargetComponent);
    const input = ngMocks.find(fixture, '#text');
    const events: string[] = [];
    const canceled: string[] = [];
    for (const name of ['focus', 'input', 'change', 'blur']) {
      input.nativeElement.addEventListener(name, (event: Event) => {
        events.push(event.type);
        event.preventDefault();
        if (event.defaultPrevented) {
          canceled.push(event.type);
        }
      });
    }

    ngMocks.change(input, 'edited');

    expect(events).toEqual(['focus', 'input', 'change', 'blur']);
    expect(canceled).toEqual([]);
    expect(fixture.point.componentInstance.text.value).toBe('edited');
  });

  it('delivers the native change event to the parent once', () => {
    const fixture = MockRender(TargetComponent);
    const input = ngMocks.find('#checkbox');
    const targets: Array<EventTarget | null> = [];
    fixture.point.nativeElement.addEventListener(
      'change',
      (event: Event) => {
        targets.push(event.target);
      },
    );

    ngMocks.change(input, true);

    expect(fixture.point.componentInstance.enabled.value).toBe(true);
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(input.nativeElement);
  });

  it('preserves nonboolean checkbox truthiness without changing other controls', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#checkbox').nativeElement;
    const values: any[] = [];
    const subscription = component.enabled.valueChanges.subscribe(
      value => values.push(value),
    );

    ngMocks.change('#checkbox', 'different');
    expect(component.enabled.value).toBe(true);
    expect(input.checked).toBe(true);
    expect(input.value).toBe('on');

    ngMocks.change('#checkbox', '');
    subscription.unsubscribe();

    expect(component.enabled.value).toBe(false);
    expect(input.checked).toBe(false);
    expect(component.enabled.dirty).toBe(true);
    expect(component.enabled.touched).toBe(true);
    expect(values).toEqual([true, false]);
    expect(component.amount.value).toBe(1);
    expect(component.amount.dirty).toBe(false);
    expect(component.amount.touched).toBe(false);
  });

  it('uses boolean checked states without replacing the checkbox option value', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#checkbox').nativeElement;

    expect(input.checked).toBe(false);

    ngMocks.change('#checkbox', true);

    expect(component.enabled.value).toBe(true);
    expect(input.checked).toBe(true);
    expect(input.value).toBe('on');

    ngMocks.change('#checkbox', false);

    expect(component.enabled.value).toBe(false);
    expect(input.checked).toBe(false);
    expect(input.value).toBe('on');
    expect(component.amount.value).toBe(1);
  });

  it('keeps numeric CVA parsing and the native value in sync', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#number').nativeElement;

    ngMocks.change('#number', '23.5');

    expect(component.amount.value).toBe(23.5);
    expect(input.value).toBe('23.5');
    expect(component.amount.dirty).toBe(true);
    expect(component.amount.touched).toBe(true);

    ngMocks.change('#number', null);

    expect(component.amount.value).toBeNull();
    expect(input.value).toBe('');
  });

  it('updates numeric controls without creating a synthetic valueAsNumber property', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#number').nativeElement;

    ngMocks.change('#number', 42);

    expect(component.amount.value).toBe(42);
    expect(input.value).toBe('42');
    expect(
      Object.getOwnPropertyDescriptor(input, 'valueAsNumber'),
    ).toBeUndefined();
  });

  it('updates the selected option and keeps subsequent control writes functional', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const select =
      ngMocks.find<HTMLSelectElement>('select').nativeElement;

    ngMocks.change('select', 'second');

    expect(component.choice.value).toBe('second');
    expect(select.selectedIndex).toBe(1);
    expect(select.options[1].selected).toBe(true);

    component.choice.setValue('first');

    expect(select.value).toBe('first');
    expect(select.selectedIndex).toBe(0);
  });

  it('updates the native text value before Angular handles the input', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#text').nativeElement;
    const native = document.createElement('input');
    native.value = 'first\r\nsecond';
    // Read through the DOM getter so a temporary value property cannot hide stale state.
    const read = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.get!;
    const values: string[] = [];
    input.addEventListener('input', () =>
      values.push(read.call(input)),
    );

    expect(input.value).toBe('initial');
    ngMocks.change('#text', 'first\r\nsecond');

    expect(values).toEqual([native.value]);
    expect(component.text.value).toBe(native.value);
    expect(input.value).toBe(native.value);
  });

  it('updates other text input types before the parent sees the edit', () => {
    MockRender(`
      <div>
        <input type="search" />
        <input type="tel" />
        <input type="password" />
        <input type="email" />
        <input type="url" />
      </div>
    `);
    const read = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.get!;
    const values: string[] = [];
    ngMocks
      .find<HTMLDivElement>('div')
      .nativeElement.addEventListener('input', (event: Event) =>
        values.push(read.call(event.target)),
      );

    ngMocks.change('[type="search"]', 'search term');
    ngMocks.change('[type="tel"]', '123');
    ngMocks.change('[type="password"]', 'secret');
    ngMocks.change('[type="email"]', 'user@example.com');
    ngMocks.change('[type="url"]', 'https://example.com');

    expect(values).toEqual([
      'search term',
      '123',
      'secret',
      'user@example.com',
      'https://example.com',
    ]);
  });

  it('uses the browser color value for the form and the input listener', () => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
    });
    const color = new FormControl('#123456');
    MockRender('<input type="color" [formControl]="color" />', {
      color,
    });
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const native = document.createElement('input');
    native.type = 'color';
    native.value = '#AABBCC';
    const values: string[] = [];
    input.addEventListener('input', () => values.push(input.value));

    ngMocks.change('input', '#AABBCC');

    expect(values).toEqual([native.value]);
    expect(color.value).toBe(native.value);
    expect(input.value).toBe(native.value);
  });

  it('exposes the native textarea value through change and blur', () => {
    MockRender('<textarea>Initial notes</textarea>');
    const textarea =
      ngMocks.find<HTMLTextAreaElement>('textarea').nativeElement;
    const native = document.createElement('textarea');
    native.value = 'first\r\nsecond';
    const read = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )!.get!;
    const values: string[] = [];
    textarea.addEventListener('change', () =>
      values.push(read.call(textarea)),
    );
    textarea.addEventListener('blur', () =>
      values.push(textarea.value),
    );

    expect(textarea.value).toBe('Initial notes');
    ngMocks.change('textarea', 'first\r\nsecond');

    expect(values).toEqual([native.value, native.value]);
    expect(textarea.value).toBe(native.value);
  });

  it('keeps normalized form writes when restoring a custom input setter', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#text').nativeElement;
    let current = input.value;
    const writes: string[] = [];
    Object.defineProperty(input, 'value', {
      configurable: true,
      get: () => current,
      set: (value: string) => {
        current = value;
        writes.push(value);
      },
    });

    // Angular writes the trimmed value back during the input event.
    const subscription = component.text.valueChanges.subscribe(
      value =>
        component.text.setValue((value || '').trim(), {
          emitEvent: false,
        }),
    );
    ngMocks.change('#text', ' updated ');
    subscription.unsubscribe();

    expect(component.text.value).toBe('updated');
    expect(input.value).toBe('updated');
    expect(writes).toEqual(['updated']);

    component.text.setValue('next');
    expect(writes).toEqual(['updated', 'next']);
  });

  it('restores the native setter after a raw edit fails during blur', () => {
    MockRender('<input />');
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const dispatch = input.dispatchEvent.bind(input);
    const values: Array<string | number> = [];
    input.dispatchEvent = (event: Event) => {
      if (event.type === 'blur') {
        values.push(input.value);
        throw new Error('dispatch failed');
      }
      return dispatch(event);
    };

    expect(() => ngMocks.change('input', 123)).toThrow(
      new Error('dispatch failed'),
    );
    expect(values).toEqual([123]);
    expect(
      Object.getOwnPropertyDescriptor(input, 'value'),
    ).toBeUndefined();
    expect(input.value).toBe('123');
  });

  it('preserves raw text CVA values while retaining the native value setter', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#text').nativeElement;

    // Existing ngMocks.change calls can send a number through a text accessor.
    ngMocks.change('#text', 123);

    expect(component.text.value).toEqual(123 as never);
    expect(input.value).toBe('123');

    component.text.setValue('updated');

    expect(input.value).toBe('updated');
    expect(
      Object.getOwnPropertyDescriptor(input, 'value'),
    ).toBeUndefined();
  });
});

describe('ng-mocks-change:native:mock', () => {
  beforeEach(() => MockBuilder(TargetComponent, TargetModule));

  it('restores a setter installed by the form while processing a raw value', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input =
      ngMocks.find<HTMLInputElement>('#text').nativeElement;
    const writes: number[] = [];
    const subscription = component.text.valueChanges.subscribe(() => {
      Object.defineProperty(input, 'value', {
        configurable: true,
        set: (value: number) => writes.push(value),
      });
    });

    ngMocks.change('#text', 123);
    subscription.unsubscribe();

    expect(writes).toEqual([123]);
  });

  it('passes the normalized input value to the mocked form binding', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const native = document.createElement('input');
    native.value = 'first\r\nsecond';

    ngMocks.change('#text', 'first\r\nsecond');

    expect(component.text.value).toBe(native.value);
    expect(
      ngMocks.find<HTMLInputElement>('#text').nativeElement.value,
    ).toBe(native.value);
  });
});
