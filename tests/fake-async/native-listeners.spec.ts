import { Directive, ElementRef } from '@angular/core';
import {
  fakeAsync,
  flushMicrotasks,
  TestBed,
} from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CheckboxDirective,
      multi: true,
    },
  ],
  selector: 'input[customCheckbox]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CheckboxDirective implements ControlValueAccessor {
  public constructor(private readonly element: ElementRef) {}

  public registerOnChange(
    callback: (checked: boolean) => void,
  ): void {
    const input: HTMLInputElement = this.element.nativeElement;
    const target: EventTarget = input;
    target.addEventListener(
      'change',
      event => {
        event.stopImmediatePropagation();
        callback(input.checked);
      },
      { once: true },
    );
  }

  public registerOnTouched(): void {}

  public writeValue(): void {}
}

describe('fake-async:native listeners', () => {
  it('restores registration after a stopped native click without advancing the clock', fakeAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CheckboxDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl(false);
    MockRender(
      '<input type="checkbox" customCheckbox [formControl]="control" />',
      { control },
    );
    const input: HTMLInputElement =
      ngMocks.find(CheckboxDirective).nativeElement;
    input.click();
    flushMicrotasks();
    expect(control.value).toBe(true);
    expect(input.addEventListener).toBe(
      HTMLInputElement.prototype.addEventListener,
    );
  }));
});
