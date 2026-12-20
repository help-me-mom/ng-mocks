import {
  CUSTOM_ELEMENTS_SCHEMA,
  Directive,
  ElementRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[toggleControl]',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ToggleDirective,
      multi: true,
    },
  ],
})
class ToggleDirective implements ControlValueAccessor {
  public readonly writes: boolean[] = [];
  public onChange: (value: boolean) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public constructor(private readonly element: ElementRef) {}

  public setDisabledState(disabled: boolean): void {
    this.element.nativeElement.disabled = disabled;
  }

  public registerOnChange(callback: (value: boolean) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: boolean): void {
    this.writes.push(value);
  }
}

/**
 * Calling the accessor directly can bypass the disabled state of a button.
 * Check writes and touches on native and custom toggles before and after enabling them.
 * A disabled fieldset must also prevent a touch.
 */
describe('ng-mocks-change:button callbacks', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ToggleDirective],
      imports: [ReactiveFormsModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    });
  });

  it('skips direct edits on a disabled button', () => {
    const control = new FormControl(false);
    MockRender(
      '<button type="button" toggleControl [formControl]="control"></button>',
      { control },
    );
    const button = ngMocks.find<HTMLButtonElement>('button');
    const toggle = ngMocks.get(button, ToggleDirective);
    button.nativeElement.disabled = true;

    ngMocks.change(button, true);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
    expect(toggle.writes).toEqual([false]);

    button.nativeElement.disabled = false;
    ngMocks.change(button, true);
    expect(control.value).toBe(true);
    expect(control.dirty).toBe(true);
    expect(toggle.writes).toEqual([false, true]);
  });

  it('respects disabled state on a custom toggle button', () => {
    const control = new FormControl({ value: false, disabled: true });
    MockRender(
      '<toggle-button toggleControl [formControl]="control"></toggle-button>',
      { control },
    );
    const button = ngMocks.find('toggle-button');
    const toggle = ngMocks.get(button, ToggleDirective);
    expect(button.nativeElement.disabled).toBe(true);

    ngMocks.change(button, true);
    ngMocks.touch(button);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);
    expect(toggle.writes).toEqual([false]);

    control.enable();
    ngMocks.change(button, true);
    ngMocks.touch(button);
    expect(control.value).toBe(true);
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(toggle.writes).toEqual([false, true]);
  });

  it('skips touch callbacks while the parent fieldset is disabled', () => {
    const control = new FormControl(false);
    MockRender(
      '<fieldset><button type="button" toggleControl [formControl]="control"></button></fieldset>',
      { control },
    );
    const fieldset = ngMocks.find<HTMLFieldSetElement>('fieldset');
    fieldset.nativeElement.disabled = true;

    ngMocks.touch('button');
    expect(control.untouched).toBe(true);

    fieldset.nativeElement.disabled = false;
    ngMocks.touch('button');
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });
});
