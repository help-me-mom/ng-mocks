import {
  afterNextRender,
  Directive,
  ElementRef,
  Injector,
  Input,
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
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[renderControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput?: () => void;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
    private readonly injector: Injector,
  ) {
    this.input = element.nativeElement;
  }

  @Input()
  public set touchEvent(name: string) {
    afterNextRender(
      () => {
        this.removeBlur?.();
        this.removeBlur = this.renderer.listen(
          this.input,
          name,
          () => {
            this.blurs += 1;
            this.onTouched();
          },
        );
      },
      { injector: this.injector },
    );
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
    if (!this.removeInput) {
      afterNextRender(
        () => {
          this.removeInput = this.renderer.listen(
            this.input,
            'input',
            () => {
              this.edits += 1;
              this.onChange(this.input.value.trim());
            },
          );
        },
        { injector: this.injector },
      );
    }
  }

  public ngOnDestroy(): void {
    this.removeInput?.();
    this.removeBlur?.();
  }
}

/**
 * An accessor can schedule listeners from writeValue and a bound input setter.
 * Check the initial write and verify that a touch alone does not edit the control.
 */
describe('ng-mocks-change:after render setup', () => {
  const template =
    '<input renderControl [touchEvent]="eventName" [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the input listener scheduled by the initial write', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, {
      control,
      eventName: 'blur',
    });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the blur listener scheduled by the bound setter', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, {
      control,
      eventName: 'blur',
    });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });
});
