import { Directive, ElementRef, OnInit } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class NativeAccessor implements ControlValueAccessor {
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
      useExisting: RegisteredDirective,
      multi: true,
    },
  ],
  selector: 'input[registered]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RegisteredDirective extends NativeAccessor {
  public blurs = 0;
  public readonly blur = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef) {
    super(element);
  }

  public registerOnChange(callback: (value: string) => void): void {
    super.registerOnChange(callback);
    const target: EventTarget = this.input;
    target.addEventListener(
      'input',
      () => this.onChange(this.input.value.trim()),
      { once: true },
    );
  }

  public registerOnTouched(callback: () => void): void {
    super.registerOnTouched(callback);
    const target: EventTarget = this.input;
    target.addEventListener('blur', this.blur, { capture: true });
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: WriterDirective,
      multi: true,
    },
  ],
  selector: 'input[nativeWriter]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class WriterDirective extends NativeAccessor {
  public blurs = 0;
  private readonly change = () =>
    this.onChange(this.input.value.trim());
  private readonly blur = () => {
    this.blurs += 1;
    this.onTouched();
  };

  public constructor(element: ElementRef) {
    super(element);
  }

  public writeValue(value: string): void {
    super.writeValue(value);
    this.input.addEventListener('input', this.change);
  }

  public setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
    this.input.addEventListener('blur', this.blur);
  }
}

describe('ng-mocks-change:native listeners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [RegisteredDirective, WriterDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the callback after the native input listener expires', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, RegisteredDirective),
    );

    ngMocks.change(element, ' first ');
    expect(control.value).toBe('first');
    ngMocks.change(element, ' second ');
    expect(control.value).toBe(' second ');
  });

  it('forgets only a matching native listener after removal', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    const accessor = ngMocks.get(element, RegisteredDirective);
    const input: HTMLInputElement = element.nativeElement;
    input.removeEventListener('blur', accessor.blur, false);
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);

    control.markAsUntouched();
    const target: EventTarget = input;
    target.removeEventListener('blur', accessor.blur, {
      capture: true,
    });
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    // Let the remaining one-time input listener expire.
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(input.removeEventListener).toBe(
      HTMLInputElement.prototype.removeEventListener,
    );
  });

  it('keeps listener removal local to the element that received the call', () => {
    const control = new FormControl('initial');
    MockRender('<input registered [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(RegisteredDirective);
    const accessor = ngMocks.get(element, RegisteredDirective);
    const input: HTMLInputElement = element.nativeElement;
    const other = document.createElement('input');
    input.removeEventListener.call(
      other,
      'blur',
      accessor.blur,
      true,
    );
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);

    // Reset must leave a replacement installed by the application intact.
    const replacement = input.removeEventListener.bind(input);
    input.removeEventListener = replacement;
    TestBed.resetTestingModule();
    expect(input.removeEventListener).toBe(replacement);
  });

  it('uses native listeners installed by writeValue and setDisabledState', () => {
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    MockRender('<input nativeWriter [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    const accessor = ngMocks.get(element, WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    control.enable();

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    // The edit dispatches blur after the input event.
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
  });

  it('uses native listeners installed in the constructor and ngOnInit', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: SetupDirective,
          multi: true,
        },
      ],
      selector: 'input[nativeSetup]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class SetupDirective extends NativeAccessor implements OnInit {
      public blurs = 0;

      public constructor(element: ElementRef) {
        super(element);
        this.input.addEventListener('keydown', () => undefined);
        this.input.addEventListener('input', () =>
          this.onChange(this.input.value.trim()),
        );
      }

      public ngOnInit(): void {
        this.input.addEventListener('blur', () => {
          this.blurs += 1;
          this.onTouched();
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [SetupDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input nativeSetup [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SetupDirective);
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(ngMocks.get(element, SetupDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);

    control.markAsUntouched();
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(ngMocks.get(element, SetupDirective).blurs).toBe(2);
  });
});
