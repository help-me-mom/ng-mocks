import {
  Directive,
  ElementRef,
  Injectable,
  OnDestroy,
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

class Writer implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public constructor(private readonly element: ElementRef) {}

  public writeValue(value: string): void {
    this.element.nativeElement.value = value;
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ListeningWriterDirective,
      multi: true,
    },
  ],
  selector: 'input[listeningWriter]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ListeningWriterDirective extends Writer implements OnDestroy {
  public readonly events: string[] = [];
  private readonly input: HTMLInputElement;
  private removeInput?: () => void;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly listener: Renderer2,
  ) {
    super(element);
    this.input = element.nativeElement;
  }

  public writeValue(value: string): void {
    super.writeValue(value);
    if (!this.removeInput) {
      this.removeInput = this.listener.listen(
        this.input,
        'input',
        () => {
          this.events.push('input');
          this.onChange(this.input.value.trim());
        },
      );
    }
  }

  public setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
    if (!this.removeBlur) {
      this.removeBlur = this.listener.listen(
        this.input,
        'blur',
        () => {
          this.events.push('blur');
          this.onTouched();
        },
      );
    }
  }

  public ngOnDestroy(): void {
    if (this.removeInput) {
      this.removeInput();
    }
    if (this.removeBlur) {
      this.removeBlur();
    }
  }
}

describe('ng-mocks-change:accessor writes', () => {
  const template =
    '<input listeningWriter [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ListeningWriterDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the input listener installed by the first writeValue', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(ListeningWriterDirective);
    const accessor = ngMocks.get(element, ListeningWriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // Only the input listener trims the model value.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(element.nativeElement.value).toBe(' updated ');
    control.setValue('parent');
    expect(element.nativeElement.value).toBe('parent');
  });

  it('uses the blur listener installed by setDisabledState', () => {
    // Older Angular versions call setDisabledState at setup only for disabled controls.
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    MockRender(template, { control });
    const element = ngMocks.find(ListeningWriterDirective);
    const accessor = ngMocks.get(element, ListeningWriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.disabled).toBe(true);

    control.enable();
    ngMocks.touch(element);

    expect(accessor.events).toEqual(['blur']);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });

  it('uses the renderer listeners installed when the control is enabled after setup', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: EnabledDirective,
          multi: true,
        },
      ],
      selector: 'input[enabledControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class EnabledDirective extends Writer implements OnDestroy {
      public blurs = 0;
      private readonly input: HTMLInputElement;
      private removeInput: () => void = () => undefined;
      private removeBlur: () => void = () => undefined;

      public constructor(
        element: ElementRef,
        private readonly listener: Renderer2,
      ) {
        super(element);
        this.input = element.nativeElement;
      }

      public setDisabledState(disabled: boolean): void {
        this.input.disabled = disabled;
        this.removeInput();
        this.removeBlur();
        if (!disabled) {
          this.removeInput = this.listener.listen(
            this.input,
            'input',
            () => this.onChange(this.input.value.trim()),
          );
          this.removeBlur = this.listener.listen(
            this.input,
            'blur',
            () => {
              this.blurs += 1;
              this.onTouched();
            },
          );
        }
      }

      public ngOnDestroy(): void {
        this.removeInput();
        this.removeBlur();
      }
    }

    TestBed.configureTestingModule({
      declarations: [EnabledDirective],
    });
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    MockRender('<input enabledControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(EnabledDirective);
    const accessor = ngMocks.get(element, EnabledDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.disabled).toBe(true);

    // Both listeners are absent until Angular enables the connected control.
    control.enable();
    expect(element.nativeElement.disabled).toBe(false);
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe(' updated ');
    expect(accessor.blurs).toBe(2);
  });

  it('tracks listeners installed by accessor service fields after setup', () => {
    @Injectable()
    class FieldAccessor implements ControlValueAccessor, OnDestroy {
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

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.onChange = callback;
      }

      public registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
      }

      public setDisabledState = (disabled: boolean): void => {
        this.input.disabled = disabled;
        this.removeBlur();
        if (disabled) {
          this.removeInput();
        } else {
          this.removeBlur = this.renderer.listen(
            this.input,
            'blur',
            () => {
              this.blurs += 1;
              this.onTouched();
            },
          );
        }
      };

      public writeValue = (value: string): void => {
        this.input.value = value;
        this.removeInput();
        if (!this.input.disabled) {
          this.removeInput = this.renderer.listen(
            this.input,
            'input',
            () => this.onChange(this.input.value.trim()),
          );
        }
      };

      public ngOnDestroy(): void {
        this.removeInput();
        this.removeBlur();
      }
    }

    @Directive({
      selector: 'input[fieldWriter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useClass: FieldAccessor,
          multi: true,
        },
      ],
    })
    class FieldWriterDirective {}

    TestBed.configureTestingModule({
      declarations: [FieldWriterDirective],
    });
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    const fixture = MockRender(
      '<input fieldWriter [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(FieldWriterDirective);
    const accessor = ngMocks.get(element, NgControl).valueAccessor;
    if (!(accessor instanceof FieldAccessor)) {
      throw new Error('Expected Angular to select FieldAccessor');
    }
    expect(element.nativeElement.disabled).toBe(true);

    // Enabling installs the blur listener. The next parent write installs the input listener.
    control.enable();
    control.setValue('parent');
    expect(element.nativeElement.value).toBe('parent');
    ngMocks.touch(element);
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe(' updated ');
    expect(accessor.blurs).toBe(2);

    // The service can lock its fields before TestBed releases the write observers.
    fixture.destroy();
    Object.freeze(accessor);
    expect(() => TestBed.resetTestingModule()).not.toThrow();
  });

  it('bypasses both renderer listeners for explicit callbacks', () => {
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    MockRender(template, { control });
    const element = ngMocks.find(ListeningWriterDirective);
    const accessor = ngMocks.get(element, ListeningWriterDirective);
    control.enable();

    ngMocks.change(element, ' direct ', 'onChange');
    expect(control.value).toBe(' direct ');
    expect(control.untouched).toBe(true);
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(accessor.events).toEqual([]);
  });
});
