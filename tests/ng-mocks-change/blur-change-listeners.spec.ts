import { Directive, ElementRef, Renderer2 } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class DeferredAccessor implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  protected readonly input: HTMLInputElement;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DeferredDirective,
      multi: true,
    },
  ],
  selector: 'input[deferredEdit]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class DeferredDirective extends DeferredAccessor {
  public blurs = 0;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    this.input.addEventListener('blur', () => {
      this.input.addEventListener('input', () =>
        callback(this.input.value.trim()),
      );
    });
  }

  public registerOnTouched(callback: () => void): void {
    super.registerOnTouched(callback);
    this.renderer.listen(this.input, 'change', () => {
      this.renderer.listen(this.input, 'blur', () => {
        this.blurs += 1;
        callback();
      });
    });
  }
}

/**
 * A blur can enable edits and a change can enable touches.
 * Check that each new listener reaches the correct form callback.
 */
describe('ng-mocks-change:blur and change setup', () => {
  it('uses the edit listener installed by a blur from registerOnChange', () => {
    TestBed.configureTestingModule({
      declarations: [DeferredDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input deferredEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(DeferredDirective);
    ngMocks.trigger(element, 'blur');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });

  it('uses the blur listener installed by a change from registerOnTouched', () => {
    TestBed.configureTestingModule({
      declarations: [DeferredDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input deferredEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(DeferredDirective);
    ngMocks.trigger(element, 'change');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(ngMocks.get(element, DeferredDirective).blurs).toBe(1);
    expect(control.pristine).toBe(true);
  });
});
