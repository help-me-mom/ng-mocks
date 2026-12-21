import {
  Directive,
  ElementRef,
  OnDestroy,
  Renderer2,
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
  selector: 'input[optionalEdit]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '(keydown)': 'startEditing?.()' },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: OptionalDirective,
      multi: true,
    },
  ],
})
class OptionalDirective implements ControlValueAccessor, OnDestroy {
  public startEditing?: () => void;
  public edits = 0;
  private removeInput?: () => void;

  public constructor(
    private readonly element: ElementRef,
    private readonly renderer: Renderer2,
  ) {}

  public registerOnChange(callback: (value: string) => void): void {
    this.startEditing = () => {
      this.removeInput?.();
      const input: HTMLInputElement = this.element.nativeElement;
      this.removeInput = this.renderer.listen(input, 'input', () => {
        this.edits += 1;
        callback(input.value.trim());
      });
    };
  }

  public registerOnTouched(): void {}

  public writeValue(value: string): void {
    this.element.nativeElement.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput?.();
  }
}

/**
 * The optional keydown callback is assigned only when Angular registers the change handler.
 * Check that calling it installs the input listener and the next edit is trimmed once.
 */
describe('ng-mocks-change:optional host listeners', () => {
  it('observes a host callback installed during form registration', () => {
    TestBed.configureTestingModule({
      declarations: [OptionalDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input optionalEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(OptionalDirective);
    ngMocks.trigger(element, 'keydown');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(ngMocks.get(element, OptionalDirective).edits).toBe(1);
  });
});
