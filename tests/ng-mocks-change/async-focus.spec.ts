import {
  AfterViewInit,
  Directive,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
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

class FocusAccessor implements ControlValueAccessor, OnDestroy {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  protected readonly input: HTMLInputElement;
  protected removeInput?: () => void;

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

  public ngOnDestroy(): void {
    if (this.removeInput) {
      this.removeInput();
    }
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DelayedDirective,
      multi: true,
    },
  ],
  selector: 'input[delayedEditor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class DelayedDirective
  extends FocusAccessor
  implements AfterViewInit, OnDestroy
{
  private removeFocus?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    this.removeFocus = this.renderer.listen(
      this.input,
      'focus',
      () => {
        if (this.removeInput) {
          this.removeInput();
        }
        this.removeInput = this.renderer.listen(
          this.input,
          'input',
          () => this.onChange(this.input.value.trim()),
        );
      },
    );
  }

  public ngOnDestroy(): void {
    if (this.removeFocus) {
      this.removeFocus();
    }
    super.ngOnDestroy();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EagerDirective,
      multi: true,
    },
  ],
  selector: 'input[eagerEditor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EagerDirective extends FocusAccessor implements OnInit {
  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    super(element);
  }

  public ngOnInit(): void {
    void this.connect();
  }

  @HostListener('focus')
  public async connect(): Promise<void> {
    await Promise.resolve();
    if (!this.removeInput) {
      this.removeInput = this.renderer.listen(
        this.input,
        'input',
        () => this.onChange(this.input.value.trim()),
      );
    }
  }
}

/**
 * The first focus can install the input handler after asynchronous setup.
 * Check that the first edit uses it and that calling the host method
 * during initialization also keeps the handler active.
 */
describe('ng-mocks-change:async focus', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [DelayedDirective, EagerDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the editor installed on focus before the first change', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input delayedEditor [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.trigger('input', 'focus');
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
  });

  it('keeps the editor installed by a host method called during initialization', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input eagerEditor [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
  });
});
