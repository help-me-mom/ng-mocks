import {
  Component,
  Directive,
  ElementRef,
  forwardRef,
  OnDestroy,
  OnInit,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => HostedFieldDirective),
      multi: true,
    },
  ],
})
class HostedFieldDirective
  implements ControlValueAccessor, OnInit, OnDestroy
{
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private readonly removeInput: () => void;
  private removeBlur: () => void = () => undefined;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
    this.removeInput = renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
  }

  public ngOnInit(): void {
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
  }

  // The accessor methods exist only on the directive instance.
  public registerOnChange = (callback: (value: string) => void) => {
    this.onChange = callback;
  };

  public registerOnTouched = (callback: () => void) => {
    this.onTouched = callback;
  };

  public writeValue = (value: string) => {
    this.input.value = value;
  };

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

@Component({
  selector: 'input[hostedControl]',
  standalone: true,
  template: '',
  hostDirectives: [HostedFieldDirective],
})
class HostedInputComponent {}

describe('ng-mocks-change:renderer-host-directives', () => {
  beforeEach(() => {
    // Angular 15 resolves the component's host directives separately from FormControlDirective.
    TestBed.configureTestingModule({
      imports: [HostedInputComponent, ReactiveFormsModule],
    });
  });

  it('commits an edit through the input listener on the host directive', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input hostedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(HostedInputComponent);
    const accessor = ngMocks.get(element, HostedFieldDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The constructor listener trims the edit. The blur listener commits it once.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('touches the control through the host directive listener installed in ngOnInit', () => {
    const control = new FormControl('initial');
    MockRender('<input hostedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(HostedInputComponent);

    ngMocks.touch(element);

    expect(ngMocks.get(element, HostedFieldDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});
