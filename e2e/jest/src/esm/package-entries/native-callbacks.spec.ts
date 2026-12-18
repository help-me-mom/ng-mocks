import { Directive, ElementRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { jest } from '@jest/globals';
import { MockRender, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Directive({
  selector: 'input[nativeControl]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: NativeDirective,
      multi: true,
    },
  ],
})
class NativeDirective implements ControlValueAccessor {
  private readonly input =
    inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  public registerOnChange(callback: (value: string) => void): void {
    this.input.addEventListener('input', () =>
      callback(this.input.value.trim()),
    );
  }

  public registerOnTouched(callback: () => void): void {
    this.input.addEventListener('blur', callback);
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }
}

describe('package entries:native callbacks', () => {
  it('dispatches events through the accessor registered in ESM', () => {
    TestBed.configureTestingModule({
      imports: [NativeDirective, ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input nativeControl [formControl]="control" />', {
      control,
    });
    const input = ngMocks.find(NativeDirective);

    commonJs.ngMocks.touch(input);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);

    commonJs.ngMocks.change(input, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
  });
});
