import { Directive, ElementRef, Renderer2 } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class KeyboardAccessor implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public removeInput: () => void = () => undefined;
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
      useExisting: KeyboardDirective,
      multi: true,
    },
  ],
  selector: 'input[keyboardEdit]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class KeyboardDirective extends KeyboardAccessor {
  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    this.renderer.listen(this.input, 'keydown', () => {
      this.removeInput();
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => callback(this.input.value.trim()),
      );
    });
  }
}

/**
 * A value accessor can install its input listener on the first keydown.
 * Check both registration paths and the direct callback after removal.
 */
describe('ng-mocks-change:keyboard setup', () => {
  it('retains the input listener installed by a constructor keydown handler', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: MaskDirective,
          multi: true,
        },
      ],
      selector: 'input[maskEdit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class MaskDirective extends KeyboardAccessor {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element);
        renderer.listen(this.input, 'keydown', () => {
          this.removeInput();
          this.removeInput = renderer.listen(
            this.input,
            'input',
            () => this.onChange(this.input.value.trim()),
          );
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [MaskDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input maskEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(MaskDirective);
    ngMocks.trigger(element, 'keydown');
    expect(control.pristine).toBe(true);
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
  });

  it('observes a lazy input listener until the accessor removes it', () => {
    TestBed.configureTestingModule({
      declarations: [KeyboardDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input keyboardEdit [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(KeyboardDirective);
    ngMocks.trigger(element, 'keydown');
    expect(control.value).toBe('initial');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    ngMocks.get(element, KeyboardDirective).removeInput();
    ngMocks.change(element, ' direct ');
    expect(control.value).toBe(' direct ');
  });
});
