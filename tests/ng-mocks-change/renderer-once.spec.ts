import {
  Directive,
  ElementRef,
  inject,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[onceControl]',
  standalone: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: OnceDirective,
      multi: true,
    },
  ],
})
class OnceDirective implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement =
    inject(ElementRef).nativeElement;

  public constructor() {
    inject(Renderer2).listen(
      this.input,
      'input',
      () => this.onChange(this.input.value.trim()),
      { once: true },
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
  }
}

describe('ng-mocks-change:one-time renderer listener', () => {
  it('leaves the registration method intact after a one-time event', () => {
    @Directive({
      selector: 'input[onceRegistration]',
      standalone: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: RegisteredDirective,
          multi: true,
        },
      ],
    })
    class RegisteredDirective implements ControlValueAccessor {
      private readonly renderer = inject(Renderer2);
      private readonly input: HTMLInputElement =
        inject(ElementRef).nativeElement;
      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.renderer.listen(
          this.input,
          'input',
          () => callback(this.input.value.trim()),
          { once: true },
        );
      }
      public registerOnTouched(): void {}
      public writeValue(value: string): void {
        this.input.value = value;
      }
    }

    TestBed.configureTestingModule({
      declarations: [RegisteredDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input onceRegistration [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(RegisteredDirective);
    const accessor = ngMocks.get(element, RegisteredDirective);
    const original = RegisteredDirective.prototype.registerOnChange;
    expect(accessor.registerOnChange).toBe(original);
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    expect(accessor.registerOnChange).toBe(original);
    Object.seal(accessor);
    expect(() => fixture.destroy()).not.toThrow();
  });

  it('observes a replacement after a one-time listener expires without an explicit cleanup', () => {
    @Directive({
      selector: 'input[onceNamedControl]',
      standalone: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: NamedControlDirective,
          multi: true,
        },
      ],
    })
    class NamedControlDirective implements ControlValueAccessor {
      private readonly renderer = inject(Renderer2);
      private readonly input: HTMLInputElement =
        inject(ElementRef).nativeElement;
      private current?: (value: string) => void;
      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        // The browser removes this listener. The accessor never calls a disposer.
        this.current = callback;
        this.renderer.listen(
          this.input,
          'input',
          () => {
            // Only the latest callback belongs to the active control.
            if (this.current === callback) {
              callback(this.input.value.trim());
            }
          },
          { once: true },
        );
      }
      public registerOnTouched(): void {}
      public writeValue(value: string): void {
        this.input.value = value;
      }
    }

    TestBed.configureTestingModule({
      declarations: [NamedControlDirective],
      imports: [ReactiveFormsModule],
    });
    const original = new FormControl('initial');
    const form = new FormGroup({ field: original });
    const fixture = MockRender(
      '<form [formGroup]="form"><input onceNamedControl formControlName="field" /></form>',
      { form },
    );
    const element = ngMocks.find(NamedControlDirective);
    const accessor = ngMocks.get(element, NamedControlDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    ngMocks.change(element, ' first ');
    expect(original.value).toBe('first');
    expect(accessor.registerOnChange).toBe(
      NamedControlDirective.prototype.registerOnChange,
    );

    const replacement = new FormControl('replacement');
    form.setControl('field', replacement);
    fixture.detectChanges();
    ngMocks.change(element, ' next ');
    expect(original.value).toBe('first');
    expect(replacement.value).toBe('next');
    expect(accessor.registerOnChange).toBe(
      NamedControlDirective.prototype.registerOnChange,
    );
  });

  it('observes a replacement control after the first listener expires', () => {
    @Directive({
      selector: 'input[onceField]',
      standalone: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: FieldDirective,
          multi: true,
        },
      ],
    })
    class FieldDirective implements ControlValueAccessor {
      public onChange: (value: string) => void = () => undefined;
      private readonly renderer = inject(Renderer2);
      private readonly input: HTMLInputElement =
        inject(ElementRef).nativeElement;
      private remove: () => void = () => undefined;
      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.remove();
        this.onChange = callback;
        this.remove = this.renderer.listen(
          this.input,
          'input',
          () => callback(this.input.value.trim()),
          { once: true },
        );
      }
      public registerOnTouched(): void {}
      public writeValue(value: string): void {
        this.input.value = value;
      }
    }

    TestBed.configureTestingModule({
      declarations: [FieldDirective],
      imports: [ReactiveFormsModule],
    });
    const original = new FormControl('initial');
    const form = new FormGroup({ field: original });
    const fixture = MockRender(
      '<form [formGroup]="form"><input onceField formControlName="field" /></form>',
      { form },
    );
    const element = ngMocks.find(FieldDirective);
    ngMocks.change(element, ' first ');
    expect(original.value).toBe('first');

    const replacement = new FormControl('replacement');
    form.setControl('field', replacement);
    fixture.detectChanges();
    ngMocks.change(element, ' next ');
    expect(replacement.value).toBe('next');
    expect(original.value).toBe('first');
  });

  it('uses the callback after the browser removes the input listener', () => {
    TestBed.configureTestingModule({
      declarations: [OnceDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input onceControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(OnceDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, OnceDirective),
    );

    // Only the first edit goes through the listener that trims the value.
    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    ngMocks.change(element, ' second ');
    expect(control.value).toBe(' second ');
  });
});
