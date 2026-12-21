import {
  Directive,
  ElementRef,
  Injectable,
  OnDestroy,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class TrimAccessor implements ControlValueAccessor, OnDestroy {
  public writeValue: (value: string) => void;
  private readonly edit: () => void;
  private readonly remove: () => void;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private readonly commit = () => this.onTouched();

  public constructor(element: ElementRef) {
    const input: HTMLInputElement = element.nativeElement;
    this.writeValue = value => {
      input.value = value;
    };
    this.edit = () => this.onChange(input.value.trim());
    this.remove = () => {
      input.removeEventListener('input', this.edit);
      input.removeEventListener('blur', this.commit);
    };
    Promise.resolve().then(() => {
      input.addEventListener('input', this.edit);
      input.addEventListener('blur', this.commit);
    });
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public ngOnDestroy(): void {
    this.remove();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useClass: TrimAccessor,
      multi: true,
    },
  ],
  selector: 'input[trimControl]',
  ['standalone' as never]: false,
})
class TrimDirective {}

/**
 * A useClass accessor keeps the native input in a constructor closure.
 * Match the deferred callbacks to the bound host so the edit is trimmed and committed on blur.
 */
describe('ng-mocks-change:native closure', () => {
  it('associates the provider callbacks with the element that owns the form control', async () => {
    TestBed.configureTestingModule({
      declarations: [TrimDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input trimControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });
});
