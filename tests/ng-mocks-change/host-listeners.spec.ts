import {
  Directive,
  ElementRef,
  HostListener,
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
  selector: 'input[masked]',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: MaskDirective,
      multi: true,
    },
  ],
  host: {
    '(click)': 'listenForBlur()',
    '(keydown)': 'startEditing()',
  },
})
class MaskDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  @HostListener('focus')
  public activate(): void {
    this.listenForInput();
  }

  public startEditing(): void {
    this.listenForInput();
  }

  private listenForInput(): void {
    this.removeInput();
    this.removeInput = this.renderer.listen(
      this.input,
      'input',
      () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      },
    );
  }

  public listenForBlur(): void {
    this.removeBlur();
    const listener = () => {
      this.blurs += 1;
      this.onTouched();
    };
    this.input.addEventListener('blur', listener);
    this.removeBlur = () =>
      this.input.removeEventListener('blur', listener);
  }

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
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

/**
 * The accessor starts listening only after a host event.
 * Check renderer input handlers installed by focus and keydown.
 * Click installs a native blur handler that must report a touch without an edit.
 */
describe('ng-mocks-change:host listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [MaskDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the renderer listener installed by a focus host listener', () => {
    const control = new FormControl('initial');
    MockRender('<input masked [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(MaskDirective);
    const mask = ngMocks.get(element, MaskDirective);
    const input: HTMLInputElement = element.nativeElement;

    ngMocks.trigger(element, 'focus');
    input.value = ' first ';
    ngMocks.trigger(element, 'input');
    expect(control.value).toBe('first');
    expect(mask.edits).toBe(1);

    ngMocks.trigger(element, 'focus');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(mask.edits).toBe(2);
    expect(control.touched).toBe(false);
  });

  it('uses the renderer listener installed by a host expression', () => {
    const control = new FormControl('initial');
    MockRender('<input masked [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(MaskDirective);
    ngMocks.trigger(element, 'keydown');
    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(ngMocks.get(element, MaskDirective).edits).toBe(1);
    expect(control.touched).toBe(false);
  });

  it('uses the native blur listener installed by a host expression', () => {
    const control = new FormControl('initial');
    MockRender('<input masked [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(MaskDirective);
    const mask = ngMocks.get(element, MaskDirective);
    ngMocks.click(element);
    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(mask.blurs).toBe(1);
    expect(mask.edits).toBe(0);
  });
});
