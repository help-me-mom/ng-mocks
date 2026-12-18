import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  ElementRef,
  Inject,
  InjectionToken,
  Injector,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Optional,
  Renderer2,
  Self,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  FormsModule,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  NgControl,
  NgModel,
  ReactiveFormsModule,
  Validator,
} from '@angular/forms';

import {
  MockDirective,
  MockInstance,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[rendererControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CvaDirective implements ControlValueAccessor, OnDestroy {
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  // The callbacks belong to the listeners. The directive has no onChange or onTouched field.
  public registerOnChange(callback: (value: string) => void): void {
    this.removeInput();
    this.removeInput = this.renderer.listen(this.input, 'input', () =>
      callback(this.input.value.trim()),
    );
  }

  public registerOnTouched(callback: () => void): void {
    this.removeBlur();
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      callback();
    });
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CallbackDirective,
      multi: true,
    },
  ],
  selector: 'input[callbackControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CallbackDirective implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(): void {}
}

@Directive({
  providers: [
    {
      provide: NG_VALIDATORS,
      useExisting: ValidatorDirective,
      multi: true,
    },
  ],
  selector: 'input[rendererValidator]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ValidatorDirective implements Validator, OnDestroy {
  public readonly events: string[] = [];
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;

  public constructor(
    private readonly element: ElementRef,
    private readonly renderer: Renderer2,
  ) {}

  public registerOnValidatorChange(callback: () => void): void {
    this.removeInput();
    this.removeBlur();
    const input = this.element.nativeElement;
    this.removeInput = this.renderer.listen(input, 'input', () => {
      this.events.push('input');
      callback();
    });
    this.removeBlur = this.renderer.listen(input, 'blur', () => {
      this.events.push('blur');
      callback();
    });
  }

  public validate(): null {
    return null;
  }

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CommitDirective,
      multi: true,
    },
  ],
  selector: 'input[commitControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CommitDirective implements ControlValueAccessor, OnDestroy {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeBlur: () => void = () => undefined;
  private removeChange: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
    this.removeBlur();
    this.removeBlur = this.renderer.listen(this.input, 'blur', () =>
      callback(this.input.value.trim()),
    );
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
    this.removeChange();
    this.removeChange = this.renderer.listen(
      this.input,
      'change',
      callback,
    );
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeBlur();
    this.removeChange();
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
  selector: 'input[writerControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class WriterDirective implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public constructor(
    private readonly element: ElementRef,
    private readonly renderer: Renderer2,
  ) {}

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.renderer.setProperty(
      this.element.nativeElement,
      'value',
      value,
    );
  }
}

@Directive({
  selector: 'input[siblingListener]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SiblingDirective implements OnInit, OnDestroy {
  public readonly events: string[] = [];
  private readonly removeInput: () => void;
  private removeBlur: () => void = () => undefined;

  public constructor(
    private readonly element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.removeInput = renderer.listen(
      element.nativeElement,
      'input',
      () => {
        this.events.push('input');
      },
    );
  }

  public ngOnInit(): void {
    this.removeBlur = this.renderer.listen(
      this.element.nativeElement,
      'blur',
      () => {
        this.events.push('blur');
      },
    );
  }

  public ngOnDestroy(): void {
    this.removeInput();
    this.removeBlur();
  }
}

@Directive({
  providers: [
    SiblingDirective,
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: InjectingDirective,
      multi: true,
    },
  ],
  selector: 'input[injectingControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class InjectingDirective extends WriterDirective {
  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    public readonly sibling: SiblingDirective,
  ) {
    super(element, renderer);
  }
}

describe('ng-mocks-change:renderer listeners', () => {
  const template =
    '<input rendererControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('tracks listeners registered through accessor fields in a custom control', () => {
    @Directive({
      selector: 'input[fieldAccessor]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: FieldDirective,
          multi: true,
        },
      ],
    })
    class FieldDirective implements ControlValueAccessor {
      public constructor(
        private readonly element: ElementRef,
        private readonly renderer: Renderer2,
      ) {}
      public registerOnChange = (
        callback: (value: string) => void,
      ) => {
        const input = this.element.nativeElement;
        this.renderer.listen(input, 'input', () =>
          callback(input.value.trim()),
        );
      };
      public registerOnTouched = (callback: () => void) => {
        this.renderer.listen(
          this.element.nativeElement,
          'blur',
          callback,
        );
      };
      public writeValue(value: string): void {
        this.element.nativeElement.value = value;
      }
    }
    @Directive({
      selector: 'input[fieldRegistration]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NgControl,
          useExisting: FieldRegistrationDirective,
        },
      ],
    })
    class FieldRegistrationDirective {
      public readonly control = new FormControl('initial');
      public readonly valueAccessor: ControlValueAccessor;
      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }
    TestBed.configureTestingModule({
      declarations: [FieldDirective, FieldRegistrationDirective],
    });
    MockRender('<input fieldAccessor fieldRegistration />');
    const element = ngMocks.find(FieldDirective);
    const { control } = ngMocks.get(
      element,
      FieldRegistrationDirective,
    );
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, FieldDirective),
    );

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    control.markAsUntouched();
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
  });

  it('uses a writeValue field called by a custom NgControl', () => {
    @Directive({
      selector: 'input[fieldWriter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: WriterDirective,
          multi: true,
        },
      ],
    })
    class WriterDirective implements ControlValueAccessor {
      public onChange: (value: string) => void = () => undefined;
      public onTouched: () => void = () => undefined;
      private remove: () => void = () => undefined;

      public constructor(
        private readonly element: ElementRef,
        private readonly renderer: Renderer2,
      ) {}

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.onChange = callback;
      }

      public registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
      }

      public writeValue = (value: string) => {
        const input = this.element.nativeElement;
        input.value = value;
        this.remove();
        this.remove = this.renderer.listen(input, 'input', () =>
          this.onChange(input.value.trim()),
        );
      };
    }

    @Directive({
      selector: 'input[writeControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: WriteControlDirective },
      ],
    })
    class WriteControlDirective {
      public readonly control = new FormControl('initial');
      public readonly valueAccessor: ControlValueAccessor;

      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
        this.valueAccessor.writeValue(this.control.value);
        this.control.registerOnChange((value: string) =>
          this.valueAccessor.writeValue(value),
        );
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [WriterDirective, WriteControlDirective],
    });
    MockRender('<input fieldWriter writeControl />');
    const element = ngMocks.find(WriterDirective);
    const { control } = ngMocks.get(element, WriteControlDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, WriterDirective),
    );

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    control.setValue('parent');
    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    ngMocks.change(element, ' direct ', 'onChange');
    expect(control.value).toBe(' direct ');
  });

  it('uses the listeners registered by a custom NgControl', () => {
    @Directive({
      selector: 'input[registerCallbacks]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NgControl,
          useExisting: RegisterCallbacksDirective,
        },
      ],
    })
    class RegisterCallbacksDirective {
      public readonly control = new FormControl('initial');
      public readonly valueAccessor: ControlValueAccessor;

      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
        this.valueAccessor.writeValue(this.control.value);
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [RegisterCallbacksDirective],
    });
    MockRender('<input rendererControl registerCallbacks />');
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    const control = ngMocks.get(element, RegisterCallbacksDirective);
    expect<object>(ngMocks.get(element, NgControl)).toBe(control);
    expect(control.valueAccessor).toBe(accessor);
    expect(element.nativeElement.value).toBe('initial');

    // Only the listeners installed during callback registration can update this control.
    ngMocks.change(element, ' updated ');
    expect(control.control.value).toBe('updated');
    expect(control.control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');

    control.control.markAsUntouched();
    ngMocks.touch(element);
    expect(control.control.touched).toBe(true);
    expect(accessor.blurs).toBe(2);
  });

  it('distinguishes change and touch listeners registered by a custom control', () => {
    @Directive({
      selector: 'input[registerCommit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: RegisterCommitDirective },
      ],
    })
    class RegisterCommitDirective {
      public readonly control = new FormControl('initial');
      public readonly valueAccessor: ControlValueAccessor;

      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
        this.valueAccessor.writeValue(this.control.value);
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [CommitDirective, RegisterCommitDirective],
    });
    MockRender('<input commitControl registerCommit />');
    const element = ngMocks.find(CommitDirective);
    const control = ngMocks.get(element, RegisterCommitDirective);
    expect(control.valueAccessor).toBe(
      ngMocks.get(element, CommitDirective),
    );
    element.nativeElement.value = ' pending ';
    ngMocks.touch(element);
    expect(control.control.touched).toBe(true);
    expect(control.control.value).toBe('initial');

    control.control.markAsUntouched();
    ngMocks.change(element, ' updated ');
    expect(control.control.value).toBe(' updated ');
    expect(control.control.untouched).toBe(true);
  });

  it('distinguishes change and touch listeners registered by a custom control factory', () => {
    const control = new FormControl('initial');
    @Directive({
      selector: 'input[factoryCommit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NgControl,
          deps: [NG_VALUE_ACCESSOR],
          useFactory: (accessors: ControlValueAccessor[]) => {
            const valueAccessor = accessors[0];
            valueAccessor.writeValue(control.value);
            valueAccessor.registerOnChange((value: string) =>
              control.setValue(value),
            );
            valueAccessor.registerOnTouched(() =>
              control.markAsTouched(),
            );
            return { control, valueAccessor };
          },
        },
      ],
    })
    class FactoryCommitDirective {}

    TestBed.configureTestingModule({
      declarations: [CommitDirective, FactoryCommitDirective],
    });
    MockRender('<input commitControl factoryCommit />');
    const element = ngMocks.find(CommitDirective);
    const registration = ngMocks.get(element, NgControl);
    expect(registration.control).toBe(control);
    expect(registration.valueAccessor).toBe(
      ngMocks.get(element, CommitDirective),
    );

    // The accessor uses blur to commit an edit and change to report a touch.
    element.nativeElement.value = ' pending ';
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');

    control.markAsUntouched();
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe(' updated ');
    expect(control.untouched).toBe(true);
  });

  it('follows callback registration in a custom control initialization hook', () => {
    @Directive({
      selector: 'input[registerOnInit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: RegisterOnInitDirective },
      ],
    })
    class RegisterOnInitDirective implements OnInit {
      public readonly control = new FormControl('initial');
      public readonly valueAccessor: ControlValueAccessor;

      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
      }

      public ngOnInit(): void {
        this.valueAccessor.writeValue(this.control.value);
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [RegisterOnInitDirective],
    });
    MockRender('<input rendererControl registerOnInit />');
    const element = ngMocks.find(CvaDirective);
    const control = ngMocks.get(element, RegisterOnInitDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(control.valueAccessor).toBe(accessor);
    ngMocks.change(element, ' updated ');
    expect(control.control.value).toBe('updated');
    expect(control.control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
  });

  it('separates the callbacks of an accessor injected directly into a custom control', () => {
    @Directive({
      selector: 'input[directCommit]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: DirectCommitDirective },
      ],
    })
    class DirectCommitDirective {
      public readonly control = new FormControl('initial');

      public constructor(
        @Self() public readonly valueAccessor: CommitDirective,
      ) {
        valueAccessor.registerOnChange(value =>
          this.control.setValue(value),
        );
        valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [CommitDirective, DirectCommitDirective],
    });
    MockRender('<input commitControl directCommit />');
    const element = ngMocks.find(CommitDirective);
    const control = ngMocks.get(element, DirectCommitDirective);
    expect(control.valueAccessor).toBe(
      ngMocks.get(element, CommitDirective),
    );
    element.nativeElement.value = ' pending ';
    ngMocks.touch(element);
    expect(control.control.touched).toBe(true);
    expect(control.control.value).toBe('initial');

    control.control.markAsUntouched();
    ngMocks.change(element, ' updated ');
    expect(control.control.value).toBe(' updated ');
    expect(control.control.untouched).toBe(true);
  });

  it('follows a local accessor service injected into a custom control', () => {
    @Directive({
      selector: 'input[serviceControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        CvaDirective,
        { provide: NgControl, useExisting: ServiceControlDirective },
      ],
    })
    class ServiceControlDirective {
      public readonly control = new FormControl('initial');

      public constructor(
        @Self() public readonly valueAccessor: CvaDirective,
      ) {
        valueAccessor.registerOnChange(value =>
          this.control.setValue(value),
        );
        valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [ServiceControlDirective],
    });
    MockRender('<input serviceControl />');
    const element = ngMocks.find(ServiceControlDirective);
    const control = ngMocks.get(element, ServiceControlDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      control.valueAccessor,
    );
    ngMocks.change(element, ' updated ');
    expect(control.control.value).toBe('updated');
    expect(control.control.touched).toBe(true);
    expect(control.valueAccessor.blurs).toBe(1);
  });

  it('keeps the accessor methods on the prototype when a custom control seals its service', () => {
    @Directive({
      selector: 'input[sealService]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        CvaDirective,
        { provide: NgControl, useExisting: SealServiceDirective },
      ],
    })
    class SealServiceDirective {
      public readonly control = new FormControl('initial');

      public constructor(
        @Self() public readonly valueAccessor: CvaDirective,
      ) {
        Object.seal(valueAccessor);
        valueAccessor.registerOnChange(value =>
          this.control.setValue(value),
        );
        valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [SealServiceDirective],
    });
    MockRender('<input sealService />');
    const element = ngMocks.find(SealServiceDirective);
    const { control, valueAccessor } = ngMocks.get(
      element,
      SealServiceDirective,
    );
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      valueAccessor,
    );
    expect(
      Object.getOwnPropertyDescriptor(
        valueAccessor,
        'registerOnChange',
      ),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(
        valueAccessor,
        'registerOnTouched',
      ),
    ).toBeUndefined();
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('keeps callback tracking when a custom control injects another factory after the accessor', () => {
    const options = new InjectionToken<string>('options');
    @Directive({
      selector: 'input[controlOptions]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: ControlOptionsDirective },
        { provide: options, useFactory: () => 'initial' },
      ],
    })
    class ControlOptionsDirective {
      public readonly control: FormControl;
      public readonly valueAccessor: ControlValueAccessor;

      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
        @Self() @Inject(options) initial: string,
      ) {
        this.control = new FormControl(initial);
        this.valueAccessor = accessors[0];
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [ControlOptionsDirective],
    });
    MockRender('<input rendererControl controlOptions />');
    const element = ngMocks.find(ControlOptionsDirective);
    const { control } = ngMocks.get(element, ControlOptionsDirective);
    expect(control.value).toBe('initial');
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('preserves a custom control replacing and deleting its service registration fields', () => {
    class FieldAccessor extends CallbackDirective {
      public constructor() {
        super();
        this.registerOnChange = this.registerOnChange.bind(this);
        this.registerOnTouched = this.registerOnTouched.bind(this);
      }
    }

    @Directive({
      selector: 'input[replaceFields]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        FieldAccessor,
        { provide: NgControl, useExisting: ReplaceFieldsDirective },
      ],
    })
    class ReplaceFieldsDirective {
      public readonly control = new FormControl('initial');

      public constructor(
        @Self() public readonly valueAccessor: FieldAccessor,
      ) {
        const register = valueAccessor.registerOnChange;
        valueAccessor.registerOnChange = callback =>
          register((value: string) => callback(value.trim()));
        // Use the prototype method again for touch.
        delete (valueAccessor as Partial<FieldAccessor>)
          .registerOnTouched;
        valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [ReplaceFieldsDirective],
    });
    MockRender('<input replaceFields />');
    const element = ngMocks.find(ReplaceFieldsDirective);
    const { control, valueAccessor } = ngMocks.get(
      element,
      ReplaceFieldsDirective,
    );
    expect(valueAccessor.registerOnTouched).toBe(
      CallbackDirective.prototype.registerOnTouched,
    );
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
  });

  it('tracks callbacks when NgControl is an alias of a factory', () => {
    const control = new FormControl('initial');
    const registration = new InjectionToken<object>('registration');
    @Directive({
      selector: 'input[factoryAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: registration },
        {
          provide: registration,
          deps: [NG_VALUE_ACCESSOR],
          useFactory: (accessors: ControlValueAccessor[]) => {
            const valueAccessor = accessors[0];
            valueAccessor.registerOnChange((value: string) =>
              control.setValue(value),
            );
            valueAccessor.registerOnTouched(() =>
              control.markAsTouched(),
            );
            return { control, valueAccessor };
          },
        },
      ],
    })
    class FactoryAliasDirective {}

    TestBed.configureTestingModule({
      declarations: [FactoryAliasDirective],
    });
    MockRender('<input rendererControl factoryAlias />');
    const element = ngMocks.find(FactoryAliasDirective);
    expect<object>(ngMocks.get(element, NgControl)).toBe(
      ngMocks.get(element, registration),
    );
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('reconnects the renderer listeners when a custom control input changes', () => {
    @Directive({
      selector: 'input[registerChanges]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: RegisterChangesDirective },
      ],
    })
    class RegisterChangesDirective implements OnChanges {
      @Input() public control = new FormControl('');
      public readonly valueAccessor: ControlValueAccessor;

      public constructor(
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
      }

      public ngOnChanges(): void {
        // Capture the current control so a stale listener would still update it.
        const control = this.control;
        this.valueAccessor.writeValue(control.value);
        this.valueAccessor.registerOnChange((value: string) =>
          control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [RegisterChangesDirective],
    });
    const original = new FormControl('initial');
    const fixture = MockRender(
      '<input rendererControl registerChanges [control]="control" />',
      { control: original },
    );
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(accessor.registerOnChange).toBe(
      CvaDirective.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      CvaDirective.prototype.registerOnTouched,
    );
    ngMocks.change(element, ' first ');
    expect(original.value).toBe('first');
    expect(original.touched).toBe(true);
    expect(accessor.blurs).toBe(1);

    original.markAsUntouched();
    const replacement = new FormControl('replacement');
    fixture.componentInstance.control = replacement;
    fixture.detectChanges();
    expect(element.nativeElement.value).toBe('replacement');
    expect(accessor.registerOnChange).toBe(
      CvaDirective.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      CvaDirective.prototype.registerOnTouched,
    );
    ngMocks.touch(element);
    expect(replacement.touched).toBe(true);
    expect(replacement.value).toBe('replacement');
    ngMocks.change(element, ' next ');
    expect(replacement.value).toBe('next');
    expect(accessor.blurs).toBe(3);
    expect(original.value).toBe('first');
    expect(original.untouched).toBe(true);
  });

  it('passes the native edit through the selected input and blur listeners', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');
    const changes: Array<string | null> = [];
    const subscription = control.valueChanges.subscribe(value =>
      changes.push(value),
    );

    // Only the renderer listener trims the edit. Blur commits it.
    ngMocks.change(element, ' updated ');
    fixture.detectChanges();
    subscription.unsubscribe();

    expect(changes).toEqual(['updated']);
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');

    control.setValue('parent');
    expect(element.nativeElement.value).toBe('parent');
  });

  it('keeps the original registration methods visible after rendering', () => {
    const change = CvaDirective.prototype.registerOnChange;
    const touch = CvaDirective.prototype.registerOnTouched;
    MockRender(template, { control: new FormControl('initial') });
    const accessor = ngMocks.findInstance(CvaDirective);

    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
  });

  @Directive({
    selector: 'input[sealedRenderer]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      CvaDirective,
      {
        provide: NG_VALUE_ACCESSOR,
        multi: true,
        deps: [CvaDirective],
        useFactory: (accessor: CvaDirective) => Object.seal(accessor),
      },
    ],
  })
  class SealedRendererDirective {}

  it('dispatches the listeners of a service sealed before reactive forms registers callbacks', () => {
    TestBed.configureTestingModule({
      declarations: [SealedRendererDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input sealedRenderer [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SealedRendererDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(Object.isSealed(accessor)).toBe(true);
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(accessor.registerOnChange).toBe(
      CvaDirective.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      CvaDirective.prototype.registerOnTouched,
    );
  });

  it('observes a sealed service when ngModel registers callbacks outside a form', async () => {
    TestBed.configureTestingModule({
      declarations: [SealedRendererDirective],
      imports: [FormsModule],
    });
    const fixture = MockRender(
      '<input sealedRenderer [(ngModel)]="inputValue" />',
      { inputValue: 'initial' },
    );
    await fixture.whenStable();
    const element = ngMocks.find(SealedRendererDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    ngMocks.change(element, ' updated ');
    expect(fixture.componentInstance.inputValue).toBe('updated');
    expect(accessor.blurs).toBe(1);
  });

  it('observes deferred registrations on a sealed service inside a form', async () => {
    TestBed.configureTestingModule({
      declarations: [SealedRendererDirective],
      imports: [FormsModule],
    });
    const change = CvaDirective.prototype.registerOnChange;
    const touch = CvaDirective.prototype.registerOnTouched;
    const fixture = MockRender(
      '<form><input sealedRenderer name="field" [(ngModel)]="inputValue" /></form>',
      { inputValue: 'initial' },
    );
    await fixture.whenStable();
    const element = ngMocks.find(SealedRendererDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    ngMocks.change(element, ' updated ');
    expect(fixture.componentInstance.inputValue).toBe('updated');
    expect(accessor.blurs).toBe(1);
    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
  });

  it('restores a replacement method on each accessor queued by the same form', async () => {
    @Directive({
      selector: 'input[replaceRegistration]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: ReplacingDirective,
          multi: true,
        },
      ],
    })
    class ReplacingDirective extends CallbackDirective {
      public readonly replacement = (
        callback: (value: string) => void,
      ) => {
        this.onChange = callback;
      };

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.registerOnChange = this.replacement;
        this.registerOnChange(callback);
      }
    }

    TestBed.configureTestingModule({
      declarations: [ReplacingDirective],
      imports: [FormsModule],
    });
    const fixture = MockRender(
      '<form><input replaceRegistration name="first" [(ngModel)]="first" /><input replaceRegistration name="second" [(ngModel)]="second" /></form>',
      { first: 'first', second: 'second' },
    );
    await fixture.whenStable();
    const elements = ngMocks.findAll(ReplacingDirective);
    const first = ngMocks.get(elements[0], ReplacingDirective);
    const second = ngMocks.get(elements[1], ReplacingDirective);
    expect(first.registerOnChange).toBe(first.replacement);
    expect(second.registerOnChange).toBe(second.replacement);

    ngMocks.change(elements[1], 'updated');
    expect(fixture.componentInstance.first).toBe('first');
    expect(fixture.componentInstance.second).toBe('updated');
  });

  it('uses the original registration methods when a factory seals its accessor', () => {
    // Angular writes debug metadata to directives. Only seal the service.
    @Directive({
      selector: 'input[sealedControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        CallbackDirective,
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [CallbackDirective],
          useFactory: (accessor: CallbackDirective) =>
            Object.seal(accessor),
        },
      ],
    })
    class SealedControlDirective {}
    TestBed.configureTestingModule({
      declarations: [SealedControlDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input sealedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(SealedControlDirective);
    const accessor = ngMocks.get(element, CallbackDirective);
    expect(Object.isSealed(accessor)).toBe(true);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(accessor.registerOnChange).toBe(
      CallbackDirective.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      CallbackDirective.prototype.registerOnTouched,
    );
    // Sealing the accessor must leave both methods on the prototype.
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnChange'),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnTouched'),
    ).toBeUndefined();
    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
  });

  it('restores a previously injected service before the accessor factory seals it', () => {
    @Directive({
      selector: 'input[earlyAccessor]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useExisting: EarlyAccessorDirective },
        CallbackDirective,
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [CallbackDirective],
          useFactory: (accessor: CallbackDirective) =>
            Object.seal(accessor),
        },
      ],
    })
    class EarlyAccessorDirective {
      public readonly control = new FormControl('initial');
      public readonly valueAccessor: ControlValueAccessor;
      public constructor(
        @Self() public readonly service: CallbackDirective,
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        public readonly accessors: ControlValueAccessor[],
      ) {
        this.valueAccessor = accessors[0];
        this.valueAccessor.registerOnChange((value: string) =>
          this.control.setValue(value),
        );
        this.valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [EarlyAccessorDirective],
    });
    MockRender('<input earlyAccessor />');
    const element = ngMocks.find(EarlyAccessorDirective);
    const directive = ngMocks.get(element, EarlyAccessorDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      directive.service,
    );
    expect(directive.accessors[0]).toBe(directive.service);
    expect(Object.isSealed(directive.service)).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(
        directive.service,
        'registerOnChange',
      ),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(
        directive.service,
        'registerOnTouched',
      ),
    ).toBeUndefined();
    ngMocks.change(element, 'updated');
    expect(directive.control.value).toBe('updated');
  });

  it('keeps the original methods when a local alias factory seals the accessor', () => {
    const sealed = new InjectionToken<CallbackDirective>('sealed');
    @Directive({
      selector: 'input[sealedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        CallbackDirective,
        {
          provide: sealed,
          deps: [CallbackDirective],
          useFactory: (value: CallbackDirective) =>
            Object.seal(value),
        },
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useExisting: sealed,
        },
        { provide: NgControl, useExisting: SealedAliasDirective },
      ],
    })
    class SealedAliasDirective {
      public readonly control = new FormControl('initial');
      public constructor(
        @Self() public readonly service: CallbackDirective,
        @Self()
        @Inject(sealed)
        public readonly valueAccessor: CallbackDirective,
        @Self()
        @Inject(NG_VALUE_ACCESSOR)
        public readonly accessors: ControlValueAccessor[],
      ) {
        valueAccessor.registerOnChange(value =>
          this.control.setValue(value),
        );
        valueAccessor.registerOnTouched(() =>
          this.control.markAsTouched(),
        );
      }
    }

    TestBed.configureTestingModule({
      declarations: [SealedAliasDirective],
    });
    MockRender('<input sealedAlias />');
    const element = ngMocks.find(SealedAliasDirective);
    const directive = ngMocks.get(element, SealedAliasDirective);
    expect(directive.accessors[0]).toBe(directive.service);
    expect(directive.valueAccessor).toBe(directive.service);
    expect(Object.isSealed(directive.service)).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(
        directive.service,
        'registerOnChange',
      ),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(
        directive.service,
        'registerOnTouched',
      ),
    ).toBeUndefined();
    ngMocks.change(element, 'updated');
    expect(directive.control.value).toBe('updated');
  });

  it('uses callbacks stored outside an accessor frozen by its factory', () => {
    let change: (value: string) => void = () => undefined;
    let touch: () => void = () => undefined;
    class FrozenAccessor implements ControlValueAccessor {
      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        change = callback;
      }

      public registerOnTouched(callback: () => void): void {
        touch = callback;
      }

      public writeValue(): void {}

      public onChange(value: string): void {
        change(value);
      }

      public onTouched(): void {
        touch();
      }
    }

    @Directive({
      selector: 'input[frozenControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        FrozenAccessor,
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [FrozenAccessor],
          useFactory: (accessor: FrozenAccessor) =>
            Object.freeze(accessor),
        },
      ],
    })
    class FrozenDirective {}

    TestBed.configureTestingModule({
      declarations: [FrozenDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input frozenControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FrozenDirective);
    const accessor = ngMocks.get(element, FrozenAccessor);
    expect(Object.isFrozen(accessor)).toBe(true);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(accessor.registerOnChange).toBe(
      FrozenAccessor.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      FrozenAccessor.prototype.registerOnTouched,
    );
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnChange'),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnTouched'),
    ).toBeUndefined();
    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
  });

  it('keeps the original registration fields when a factory freezes its service', () => {
    let change: (value: string) => void = () => undefined;
    let touch: () => void = () => undefined;
    const registerChange = (callback: (value: string) => void) => {
      change = callback;
    };
    const registerTouch = (callback: () => void) => {
      touch = callback;
    };
    class FrozenFields implements ControlValueAccessor {
      public registerOnChange = registerChange;
      public registerOnTouched = registerTouch;
      public writeValue(): void {}
      public onChange(value: string): void {
        change(value);
      }
      public onTouched(): void {
        touch();
      }
    }

    @Directive({
      selector: 'input[frozenFields]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        FrozenFields,
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [FrozenFields],
          useFactory: (accessor: FrozenFields) =>
            Object.freeze(accessor),
        },
      ],
    })
    class FrozenFieldsDirective {}

    TestBed.configureTestingModule({
      declarations: [FrozenFieldsDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input frozenFields [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FrozenFieldsDirective);
    const accessor = ngMocks.get(element, FrozenFields);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(accessor.registerOnChange).toBe(registerChange);
    expect(accessor.registerOnTouched).toBe(registerTouch);
    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
  });

  it('dispatches edits through a listener registered by a frozen accessor field', () => {
    @Directive({
      selector: 'input[frozenListener]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [ElementRef, Renderer2],
          useFactory: (element: ElementRef, renderer: Renderer2) =>
            Object.freeze({
              registerOnChange: (
                callback: (value: string) => void,
              ) => {
                const input = element.nativeElement;
                renderer.listen(input, 'input', () =>
                  callback(input.value.trim()),
                );
              },
              registerOnTouched: (callback: () => void) => {
                renderer.listen(
                  element.nativeElement,
                  'blur',
                  callback,
                );
              },
              writeValue: (value: string) => {
                element.nativeElement.value = value;
              },
            }),
        },
      ],
    })
    class FrozenListenerDirective {}

    TestBed.configureTestingModule({
      declarations: [FrozenListenerDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input frozenListener [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FrozenListenerDirective);
    expect(
      Object.isFrozen(ngMocks.get(element, NgControl).valueAccessor),
    ).toBe(true);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('uses the replacement listeners of a frozen accessor after a group update', () => {
    @Directive({
      selector: 'input[frozenGroup]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [ElementRef, Renderer2],
          useFactory: (element: ElementRef, renderer: Renderer2) => {
            const input = element.nativeElement;
            let removeInput: () => void = () => undefined;
            let removeBlur: () => void = () => undefined;
            return Object.freeze({
              registerOnChange: (
                callback: (value: string) => void,
              ) => {
                removeInput();
                removeInput = renderer.listen(input, 'input', () =>
                  callback(input.value.trim()),
                );
              },
              registerOnTouched: (callback: () => void) => {
                removeBlur();
                removeBlur = renderer.listen(input, 'blur', callback);
              },
              writeValue: (value: string) => {
                input.value = value;
              },
            });
          },
        },
      ],
    })
    class FrozenGroupDirective {}

    TestBed.configureTestingModule({
      declarations: [FrozenGroupDirective],
    });
    const original = new FormControl('initial');
    const form = new FormGroup({ field: original });
    MockRender(
      '<form [formGroup]="form"><input frozenGroup formControlName="field" /></form>',
      { form },
    );
    const element = ngMocks.find(FrozenGroupDirective);
    const replacement = new FormControl('replacement');
    form.setControl('field', replacement);

    ngMocks.touch(element);
    expect(replacement.touched).toBe(true);
    expect(original.untouched).toBe(true);
    ngMocks.change(element, ' updated ');
    expect(replacement.value).toBe('updated');
    expect(original.value).toBe('initial');
  });

  it('uses the listener registered by a locked accessor with public callbacks', () => {
    @Directive({
      selector: 'input[lockedCallbacks]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: LockedCallbacksDirective,
          multi: true,
        },
      ],
    })
    class LockedCallbacksDirective extends CallbackDirective {
      public blurs = 0;
      public constructor(private readonly element: ElementRef) {
        super();
        Object.defineProperty(this, 'registerOnChange', {
          value: this.registerOnChange,
        });
        Object.defineProperty(this, 'registerOnTouched', {
          value: this.registerOnTouched,
        });
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const input = this.element.nativeElement;
        input.addEventListener('input', () =>
          this.onChange(input.value.trim()),
        );
      }

      public registerOnTouched(callback: () => void): void {
        super.registerOnTouched(callback);
        this.element.nativeElement.addEventListener('blur', () => {
          this.blurs += 1;
          this.onTouched();
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [LockedCallbacksDirective, ValidatorDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input lockedCallbacks rendererValidator [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(LockedCallbacksDirective);
    const accessor = ngMocks.get(element, LockedCallbacksDirective);
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);

    ngMocks.change(element, ' direct ', 'onChange');
    ngMocks.touch(element, 'onTouched');
    expect(control.value).toBe(' direct ');
    expect(accessor.blurs).toBe(1);
  });

  it('uses the visible callback of a frozen accessor registered by NgForm', async () => {
    let change: (value: string) => void = () => undefined;
    @Directive({
      selector: 'input[deferredCallback]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () =>
            Object.freeze({
              registerOnChange: (
                callback: (value: string) => void,
              ) => {
                change = callback;
              },
              registerOnTouched: () => undefined,
              onChange: (value: string) => change(value),
              writeValue: () => undefined,
            }),
        },
      ],
    })
    class DeferredCallbackDirective {}

    TestBed.configureTestingModule({
      declarations: [DeferredCallbackDirective],
      imports: [FormsModule],
    });
    const fixture = MockRender(
      '<form><input deferredCallback name="field" [(ngModel)]="inputValue" /></form>',
      { inputValue: 'initial' },
    );
    await fixture.whenStable();
    ngMocks.change(
      ngMocks.find(DeferredCallbackDirective),
      'updated',
    );
    expect(fixture.componentInstance.inputValue).toBe('updated');
  });

  it('dispatches events for a hidden callback of a locked accessor registered by NgForm', async () => {
    @Directive({
      selector: 'input[deferredEvents]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: DeferredEventsDirective,
          multi: true,
        },
      ],
    })
    class DeferredEventsDirective extends CvaDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
        Object.defineProperty(this, 'registerOnChange', {
          value: this.registerOnChange,
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [DeferredEventsDirective],
      imports: [FormsModule],
    });
    const fixture = MockRender(
      '<form><input deferredEvents name="field" [(ngModel)]="inputValue" /></form>',
      { inputValue: 'initial' },
    );
    await fixture.whenStable();
    ngMocks.change(
      ngMocks.find(DeferredEventsDirective),
      ' updated ',
    );
    expect(fixture.componentInstance.inputValue).toBe('updated');
  });

  it('reports unknown callbacks on a frozen accessor without a listener', () => {
    let change: (value: string) => void = () => undefined;
    let touch: () => void = () => undefined;
    @Directive({
      selector: 'input[customFrozen]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () =>
            Object.freeze({
              registerOnChange: (
                callback: (value: string) => void,
              ) => {
                change = callback;
              },
              registerOnTouched: (callback: () => void) => {
                touch = callback;
              },
              customChange: (value: string) => change(value),
              customTouch: () => touch(),
              writeValue: () => undefined,
            }),
        },
      ],
    })
    class CustomFrozenDirective {}

    TestBed.configureTestingModule({
      declarations: [CustomFrozenDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input customFrozen [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CustomFrozenDirective);
    const before = element.nativeElement.value;
    expect(() => ngMocks.change(element, 'ignored')).toThrow();
    expect(() => ngMocks.touch(element)).toThrow();
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
    expect(element.nativeElement.value).toBe(before);

    ngMocks.change(element, 'updated', 'customChange');
    ngMocks.touch(element, 'customTouch');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('keeps validator events separate from frozen registration fields', () => {
    let change: (value: string) => void = () => undefined;
    let touch: () => void = () => undefined;
    @Directive({
      selector: 'input[frozenCallbacks]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          useFactory: () =>
            Object.freeze({
              registerOnChange: (
                callback: (value: string) => void,
              ) => {
                change = callback;
              },
              registerOnTouched: (callback: () => void) => {
                touch = callback;
              },
              onChange: (value: string) => change(value),
              onTouched: () => touch(),
              writeValue: () => undefined,
            }),
        },
      ],
    })
    class FrozenCallbacksDirective {}

    TestBed.configureTestingModule({
      declarations: [FrozenCallbacksDirective, ValidatorDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input frozenCallbacks rendererValidator [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(FrozenCallbacksDirective);
    ngMocks.change(element, 'updated');
    ngMocks.touch(element);
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(ngMocks.get(element, ValidatorDirective).events).toEqual(
      [],
    );
  });

  it('disconnects listeners without adding methods to a sealed accessor', () => {
    const fixture = MockRender(template, {
      control: new FormControl('initial'),
    });
    const accessor = ngMocks.findInstance(CvaDirective);
    Object.seal(accessor);

    fixture.destroy();

    expect(accessor.registerOnChange).toBe(
      CvaDirective.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      CvaDirective.prototype.registerOnTouched,
    );
  });

  it('touches the control through the renderer without an edit', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(CvaDirective);
    expect(control.untouched).toBe(true);

    ngMocks.touch(element);

    expect(ngMocks.get(element, CvaDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('initial');
  });

  it('uses the listeners registered by ngModel inside a form', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const fixture = MockRender(
      `<form>
        <input rendererControl name="inputName" [(ngModel)]="inputValue" />
      </form>`,
      { inputValue: 'initial' },
    );
    // NgForm connects the accessor after the first change detection.
    await fixture.whenStable();
    const element = ngMocks.find(CvaDirective);
    const model = ngMocks.get(element, NgModel);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(model.valueAccessor).toBe(accessor);
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' updated ');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.inputValue).toBe('updated');
    expect(model.control.value).toBe('updated');
    expect(model.control.dirty).toBe(true);
    expect(model.control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the new callbacks after replacing the formControl input', () => {
    const original = new FormControl('original');
    const fixture = MockRender(template, { control: original });
    const element = ngMocks.find(CvaDirective);
    const replacement = new FormControl('replacement');
    fixture.componentInstance.control = replacement;
    fixture.detectChanges();

    ngMocks.change(element, ' updated ');

    expect(replacement.value).toBe('updated');
    expect(replacement.touched).toBe(true);
    expect(original.value).toBe('original');
    expect(original.untouched).toBe(true);
  });

  it('keeps registerOnChange wrapped by a sibling directive after replacing the control', () => {
    @Directive({
      selector: 'input[trimChange]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class TrimDirective {
      public constructor(@Self() accessor: CallbackDirective) {
        const register = accessor.registerOnChange.bind(accessor);
        accessor.registerOnChange = callback =>
          register((value: string) => callback(value.trim()));
      }
    }

    TestBed.configureTestingModule({
      declarations: [CallbackDirective, TrimDirective],
    });
    const original = new FormControl('original');
    const fixture = MockRender(
      '<input callbackControl trimChange [formControl]="control" />',
      { control: original },
    );
    const element = ngMocks.find(CallbackDirective);
    const accessor = ngMocks.get(element, CallbackDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    ngMocks.change(element, ' first ');
    expect(original.value).toBe('first');

    // Angular must register the replacement through the same trimming wrapper.
    const replacement = new FormControl('replacement');
    fixture.componentInstance.control = replacement;
    fixture.detectChanges();
    ngMocks.change(element, ' next ');
    expect(replacement.value).toBe('next');
    expect(original.value).toBe('first');
  });

  it('restores both registration methods after replacing the formControl input', () => {
    const fixture = MockRender(template, {
      control: new FormControl('initial'),
    });
    const accessor = ngMocks.findInstance(CvaDirective);
    const change = accessor.registerOnChange;
    const touch = accessor.registerOnTouched;

    // Angular disconnects the old control before it registers the new callbacks.
    fixture.componentInstance.control = new FormControl(
      'replacement',
    );
    fixture.detectChanges();

    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
    Object.seal(accessor);
    fixture.destroy();
  });

  it('keeps the renderer callbacks when ngModel changes its name', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const fixture = MockRender(
      '<input rendererControl [name]="inputName" [(ngModel)]="inputValue" />',
      { inputName: 'first', inputValue: 'initial' },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);
    const change = accessor.registerOnChange;
    const touch = accessor.registerOnTouched;
    fixture.componentInstance.inputName = 'next';
    fixture.detectChanges();
    await fixture.whenStable();
    const element = ngMocks.find(CvaDirective);

    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
    ngMocks.touch(element);
    expect(ngMocks.get(element, NgModel).control.touched).toBe(true);
    ngMocks.change(element, ' updated ');
    expect(fixture.componentInstance.inputValue).toBe('updated');
  });

  it('restores the registration methods after ngModel reconnects inside a form', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const fixture = MockRender(
      '<form><input rendererControl [name]="inputName" [(ngModel)]="inputValue" /></form>',
      { inputName: 'first', inputValue: 'initial' },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);
    const change = accessor.registerOnChange;
    const touch = accessor.registerOnTouched;

    fixture.componentInstance.inputName = 'next';
    fixture.detectChanges();
    await fixture.whenStable();

    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
    ngMocks.change('input', ' updated ');
    expect(fixture.componentInstance.inputValue).toBe('updated');
  });

  it('observes both registrations when a form queues two renames', async () => {
    TestBed.configureTestingModule({ imports: [FormsModule] });
    const fixture = MockRender(
      '<form><input rendererControl [name]="inputName" [(ngModel)]="inputValue" /></form>',
      { inputName: 'first', inputValue: 'initial' },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);
    const change = accessor.registerOnChange;
    const touch = accessor.registerOnTouched;

    fixture.componentInstance.inputName = 'second';
    fixture.detectChanges();
    fixture.componentInstance.inputName = 'third';
    fixture.detectChanges();
    await fixture.whenStable();

    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
    ngMocks.change('input', ' updated ');
    expect(fixture.componentInstance.inputValue).toBe('updated');
    expect(accessor.blurs).toBe(1);
  });

  it('leaves registration methods intact when the formControlName input changes', () => {
    const form = new FormGroup({
      first: new FormControl('initial'),
      next: new FormControl('replacement'),
    });
    const fixture = MockRender(
      '<form [formGroup]="form"><input rendererControl [formControlName]="key" /></form>',
      { form, key: 'first' },
    );
    const accessor = ngMocks.findInstance(CvaDirective);
    const change = accessor.registerOnChange;
    const touch = accessor.registerOnTouched;

    fixture.componentInstance.key = 'next';
    fixture.detectChanges();

    expect(accessor.registerOnChange).toBe(change);
    expect(accessor.registerOnTouched).toBe(touch);
  });

  it('retains a registration method replaced while reconnecting a named control', () => {
    const form = new FormGroup({ field: new FormControl('initial') });
    MockRender(
      '<form [formGroup]="form"><input rendererControl formControlName="field" /></form>',
      { form },
    );
    const accessor = ngMocks.findInstance(CvaDirective);
    const replacement = accessor.registerOnChange.bind(accessor);
    accessor.registerOnChange = callback => {
      accessor.registerOnChange = replacement;
      replacement(callback);
    };

    form.setControl('field', new FormControl('replacement'));

    expect(accessor.registerOnChange).toBe(replacement);
    ngMocks.change(ngMocks.find(CvaDirective), ' next ');
    expect(form.controls.field.value).toBe('next');
  });

  it('follows a registration field installed by the prototype during cleanup', () => {
    @Directive({
      selector: 'input[replaceRegistration]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: ReplacingDirective,
          multi: true,
        },
      ],
    })
    class ReplacingDirective extends CvaDirective {
      private count = 0;
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        this.count += 1;
        if (this.count === 2) {
          this.registerOnChange = next =>
            super.registerOnChange(next);
        }
      }
    }

    TestBed.configureTestingModule({
      declarations: [ReplacingDirective],
    });
    const form = new FormGroup({ field: new FormControl('initial') });
    MockRender(
      '<form [formGroup]="form"><input replaceRegistration formControlName="field" /></form>',
      { form },
    );
    form.setControl('field', new FormControl('replacement'));

    ngMocks.change(ngMocks.find(ReplacingDirective), ' next ');
    expect(form.controls.field.value).toBe('next');
  });

  it('restores a prototype after a temporary registration field deletes itself on reconnection', () => {
    @Directive({
      selector: 'input[temporaryRegistration]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: TemporaryDirective,
          multi: true,
        },
      ],
    })
    class TemporaryDirective extends CvaDirective {
      private count = 0;
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        this.count += 1;
        if (this.count === 2) {
          // Angular runs cleanup before registering the new control's callback.
          this.registerOnChange = next => {
            delete (this as Partial<TemporaryDirective>)
              .registerOnChange;
            this.registerOnChange(next);
          };
        }
      }
    }

    const original = TemporaryDirective.prototype.registerOnChange;
    TestBed.configureTestingModule({
      declarations: [TemporaryDirective],
    });
    const form = new FormGroup({ field: new FormControl('initial') });
    MockRender(
      '<form [formGroup]="form"><input temporaryRegistration formControlName="field" /></form>',
      { form },
    );
    form.setControl('field', new FormControl('replacement'));

    expect(TemporaryDirective.prototype.registerOnChange).toBe(
      original,
    );
    expect(
      ngMocks.findInstance(TemporaryDirective).registerOnChange,
    ).toBe(original);
    ngMocks.change(ngMocks.find(TemporaryDirective), ' next ');
    expect(form.controls.field.value).toBe('next');
  });

  it('retains a deletion that restores the prototype method during a group update', () => {
    const form = new FormGroup({ field: new FormControl('initial') });
    MockRender(
      '<form [formGroup]="form"><input rendererControl formControlName="field" /></form>',
      { form },
    );
    const accessor = ngMocks.findInstance(CvaDirective);
    accessor.registerOnChange = callback => {
      delete (accessor as Partial<CvaDirective>).registerOnChange;
      accessor.registerOnChange(callback);
    };

    form.setControl('field', new FormControl('replacement'));

    expect(accessor.registerOnChange).toBe(
      CvaDirective.prototype.registerOnChange,
    );
    ngMocks.change(ngMocks.find(CvaDirective), ' next ');
    expect(form.controls.field.value).toBe('next');
  });

  it('uses the new listeners after the group replaces a named control', () => {
    const original = new FormControl('original');
    const form = new FormGroup({ field: original });
    const fixture = MockRender(
      `<form [formGroup]="form">
        <input rendererControl formControlName="field" />
      </form>`,
      { form },
    );
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(element.nativeElement.value).toBe('original');

    // Angular registers new callbacks on the same accessor.
    const replacement = new FormControl('replacement', {
      updateOn: 'blur',
    });
    form.setControl('field', replacement);
    fixture.detectChanges();
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('replacement');

    ngMocks.touch(element);
    expect(replacement.touched).toBe(true);
    expect(replacement.pristine).toBe(true);
    ngMocks.change(element, ' updated ');

    expect(replacement.value).toBe('updated');
    expect(replacement.dirty).toBe(true);
    expect(accessor.blurs).toBe(2);
    expect(original.value).toBe('original');
    expect(original.pristine).toBe(true);
    expect(original.untouched).toBe(true);
  });

  it('touches the control without committing an edit registered on blur', () => {
    TestBed.configureTestingModule({
      declarations: [CommitDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input commitControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CommitDirective);
    element.nativeElement.value = ' pending ';

    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe(' pending ');
  });

  it('changes the control without invoking a touch listener registered on change', () => {
    TestBed.configureTestingModule({
      declarations: [CommitDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input commitControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CommitDirective);

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe(' updated ');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('keeps the selected callbacks when a validator listens on the same input', () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective, ValidatorDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input callbackControl rendererValidator [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(CallbackDirective);
    const validator = ngMocks.get(element, ValidatorDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, CallbackDirective),
    );

    // The validator registered listeners during setup. Only the accessor can report an edit.
    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(validator.events).toEqual([]);

    ngMocks.trigger(element, 'input');
    ngMocks.trigger(element, 'blur');
    expect(validator.events).toEqual(['input', 'blur']);
  });

  it('keeps sibling setup listeners separate when the accessor only writes through the renderer', () => {
    TestBed.configureTestingModule({
      declarations: [WriterDirective, SiblingDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input writerControl siblingListener [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(WriterDirective);
    const sibling = ngMocks.get(element, SiblingDirective);

    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(control.untouched).toBe(true);

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(sibling.events).toEqual([]);
  });

  it('dispatches the factory events when the returned accessor does not expose cleanup', () => {
    let cleanup: () => void = () => undefined;
    TestBed.configureTestingModule({
      declarations: [WriterDirective],
    }).overrideDirective(WriterDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [WriterDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: WriterDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              const input = element.nativeElement;
              const removeInput = renderer.listen(
                input,
                'input',
                () => accessor.onChange(input.value.trim()),
              );
              const removeBlur = renderer.listen(input, 'blur', () =>
                accessor.onTouched(),
              );
              cleanup = () => {
                removeInput();
                removeBlur();
              };
              return accessor;
            },
          },
        ],
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    // Both disposers are hidden inside cleanup. Dispatch input and blur to commit the trimmed edit.
    ngMocks.change(element, ' updated ');
    cleanup();
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('uses the factory listeners retained by the accessor it returns', () => {
    let removeInput: () => void = () => undefined;
    let removeBlur: () => void = () => undefined;
    TestBed.configureTestingModule({
      declarations: [WriterDirective],
    }).overrideDirective(WriterDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [WriterDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: WriterDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              const input = element.nativeElement;
              removeInput = renderer.listen(input, 'input', () =>
                accessor.onChange(input.value.trim()),
              );
              removeBlur = renderer.listen(input, 'blur', () =>
                accessor.onTouched(),
              );
              return Object.assign(accessor, {
                removeInput,
                removeBlur,
              });
            },
          },
        ],
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, WriterDirective),
    );

    // Both handlers belong to the writer. Blur commits its trimmed value.
    ngMocks.change(element, ' updated ');
    removeInput();
    removeBlur();
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('uses factory listeners when the accessor groups their cleanup callbacks in an object', () => {
    const cleanup: { input: () => void; blur: () => void } = {
      input: () => undefined,
      blur: () => undefined,
    };
    TestBed.configureTestingModule({
      declarations: [WriterDirective],
    }).overrideDirective(WriterDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [WriterDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: WriterDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              const input = element.nativeElement;
              cleanup.input = renderer.listen(input, 'input', () =>
                accessor.onChange(input.value.trim()),
              );
              cleanup.blur = renderer.listen(input, 'blur', () =>
                accessor.onTouched(),
              );
              return Object.assign(accessor, { cleanup });
            },
          },
        ],
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, WriterDirective),
    );
    expect(element.nativeElement.value).toBe('initial');

    // The input listener trims the model value. Blur commits the edit.
    ngMocks.change(element, ' updated ');
    cleanup.input();
    cleanup.blur();
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('uses factory listeners stored in a record without a prototype and a Set', () => {
    const cleanup: { input: () => void } = Object.create(null);
    let removeBlur: () => void = () => undefined;
    let blurs = 0;
    TestBed.configureTestingModule({
      declarations: [WriterDirective],
    }).overrideDirective(WriterDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [WriterDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: WriterDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              const input = element.nativeElement;
              cleanup.input = renderer.listen(input, 'input', () =>
                accessor.onChange(input.value.trim()),
              );
              removeBlur = renderer.listen(input, 'blur', () => {
                blurs += 1;
                accessor.onTouched();
              });
              return Object.assign(accessor, {
                cleanup,
                // Discovery must leave unrelated cleanup callbacks idle.
                removers: new Set([
                  removeBlur,
                  () => {
                    throw new Error('unexpected cleanup');
                  },
                ]),
              });
            },
          },
        ],
      },
    });
    const control = new FormControl('initial');
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, WriterDirective),
    );

    // Check the blur listener before the edit can dispatch its own blur.
    ngMocks.touch(element);
    expect(blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');

    // Only the input listener trims the model value.
    ngMocks.change(element, ' updated ');
    cleanup.input();
    removeBlur();
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(blurs).toBe(2);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('finds the factory listener in a Map beside an unrelated Set proxy', () => {
    const cleanup = new Map<string, () => void>();
    TestBed.configureTestingModule({
      declarations: [WriterDirective],
    }).overrideDirective(WriterDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [WriterDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: WriterDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              const input = element.nativeElement;
              cleanup.set(
                'input',
                renderer.listen(input, 'input', () =>
                  accessor.onChange(input.value.trim()),
                ),
              );
              return Object.assign(accessor, {
                // The native Set iterator cannot use the proxy as its receiver.
                selected: new Proxy(new Set<string>(), {}),
                cleanup,
              });
            },
          },
        ],
      },
    });
    const control = new FormControl('initial');
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, WriterDirective),
    );

    // Only the live input listener trims the edit.
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe(' updated ');

    cleanup.get('input')!();
    ngMocks.change(element, ' direct ');
    expect(control.value).toBe(' direct ');
  });

  it('uses the factory input listener unless the caller selects the change callback', () => {
    let inputs = 0;
    let removeInput: () => void = () => undefined;
    TestBed.configureTestingModule({
      declarations: [WriterDirective],
    }).overrideDirective(WriterDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [WriterDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: WriterDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              removeInput = renderer.listen(
                element.nativeElement,
                'input',
                () => {
                  inputs += 1;
                },
              );
              return accessor;
            },
          },
        ],
      },
    });
    const control = new FormControl('initial');
    MockRender('<input writerControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(WriterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, WriterDirective),
    );
    expect(element.nativeElement.value).toBe('initial');

    // The factory observes DOM events. Only the explicit callback writes the model.
    ngMocks.change(element, 'native');
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('native');
    expect(inputs).toBe(1);
    inputs = 0;

    // Only the writer's registered callback updates the control.
    ngMocks.change(element, 'updated', 'onChange');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(inputs).toBe(0);

    ngMocks.trigger(element, 'input');
    removeInput();
    expect(inputs).toBe(1);
  });

  it('dispatches events before using explicit callbacks on an accessor supplied by the module', () => {
    const accessor = new CallbackDirective();
    const events: string[] = [];
    let removeInput: () => void = () => undefined;
    let removeBlur: () => void = () => undefined;
    @Directive({
      selector: 'input[moduleWriter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [CallbackDirective, ElementRef, Renderer2],
          useFactory: (
            writer: CallbackDirective,
            element: ElementRef,
            renderer: Renderer2,
          ) => {
            removeInput = renderer.listen(
              element.nativeElement,
              'input',
              () => {
                events.push('input');
              },
            );
            removeBlur = renderer.listen(
              element.nativeElement,
              'blur',
              () => {
                events.push('blur');
              },
            );
            return writer;
          },
        },
      ],
    })
    class ModuleWriterDirective {}

    TestBed.configureTestingModule({
      declarations: [ModuleWriterDirective],
      providers: [{ provide: CallbackDirective, useValue: accessor }],
    });
    const control = new FormControl('initial');
    MockRender('<input moduleWriter [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ModuleWriterDirective);
    expect(element.providerTokens.indexOf(CallbackDirective)).toBe(
      -1,
    );
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The factory observes DOM events. Only the explicit callback writes the model.
    ngMocks.change(element, 'native');
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('native');
    expect(events).toEqual(['input', 'blur']);
    events.length = 0;

    // The factory listens on the input. The module accessor uses direct callbacks.
    ngMocks.change(element, 'updated', 'onChange');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(events).toEqual([]);

    ngMocks.trigger(element, 'input');
    ngMocks.trigger(element, 'blur');
    removeInput();
    removeBlur();
    expect(events).toEqual(['input', 'blur']);
  });

  it('does not count a listener installed while resolving a constructor dependency', () => {
    TestBed.configureTestingModule({
      declarations: [InjectingDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input injectingControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(InjectingDirective);
    const accessor = ngMocks.get(element, InjectingDirective);

    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(accessor.sibling.events).toEqual([]);

    ngMocks.trigger(element, 'input');
    expect(accessor.sibling.events).toEqual(['input']);
  });

  describe('mocked constructor dependency', () => {
    MockInstance.scope();

    it('leaves the listener of the injected mock on the sibling', () => {
      const sibling = MockDirective(SiblingDirective);
      // Angular creates the component first, so the injected directive is still pending.
      @Component({
        selector: 'input[customControl]',
        template: '',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      })
      class AccessorComponent extends WriterDirective {
        public constructor(
          element: ElementRef,
          renderer: Renderer2,
          @Optional() @Self() control: NgControl,
          @Inject(sibling)
          public readonly dependency: SiblingDirective,
        ) {
          super(element, renderer);
          if (control) {
            control.valueAccessor = this;
          }
        }
      }

      const events: string[] = [];
      let remove: () => void = () => undefined;
      // The mock installs its listener before the accessor constructor returns.
      MockInstance(SiblingDirective, (_instance, injector) => {
        const input = injector!.get(ElementRef).nativeElement;
        remove = injector!
          .get(Renderer2)
          .listen(input, 'input', () => {
            events.push('input');
          });
      });
      TestBed.configureTestingModule({
        declarations: [AccessorComponent, sibling],
      });
      const control = new FormControl('initial');
      MockRender(
        '<input customControl siblingListener [formControl]="control" />',
        { control },
      );
      const element = ngMocks.find(AccessorComponent);
      const accessor = ngMocks.get(element, AccessorComponent);
      expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
        accessor,
      );
      expect(accessor.dependency).toBe(ngMocks.get(element, sibling));

      ngMocks.change(element, 'updated');
      expect(control.value).toBe('updated');
      expect(control.dirty).toBe(true);
      expect(events).toEqual([]);
      ngMocks.trigger(element, 'input');
      expect(events).toEqual(['input']);
      remove();
    });
  });

  it('keeps the change callback when ngOnInit resolves a local listener', () => {
    @Directive({
      selector: 'input[lazyControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [SiblingDirective],
    })
    class LazyDirective implements ControlValueAccessor, OnInit {
      public sibling?: SiblingDirective;
      public onChange: (value: string) => void = () => undefined;
      public onTouched: () => void = () => undefined;

      public constructor(
        private readonly element: ElementRef,
        private readonly injector: Injector,
        @Self() control: NgControl,
      ) {
        control.valueAccessor = this;
      }

      public ngOnInit(): void {
        // Only the local provider listens for input events.
        this.sibling = this.injector.get(SiblingDirective);
      }

      public registerOnChange = (
        callback: (value: string) => void,
      ) => {
        this.onChange = callback;
      };

      public registerOnTouched = (callback: () => void) => {
        this.onTouched = callback;
      };

      public writeValue = (value: string) => {
        this.element.nativeElement.value = value;
      };
    }

    TestBed.configureTestingModule({
      declarations: [LazyDirective],
      imports: [CommonModule],
    });
    const controls = [
      new FormControl('initial'),
      new FormControl('initial'),
    ];
    MockRender(
      '<input *ngFor="let control of controls" lazyControl [formControl]="control" />',
      { controls },
    );
    const elements = ngMocks.findAll(LazyDirective);
    expect(elements.length).toBe(2);

    // View Engine creates both inputs before either one requests the shared provider definition.
    for (let index = 0; index < elements.length; index += 1) {
      const element = elements[index];
      const control = controls[index];
      const accessor = ngMocks.get(element, LazyDirective);
      const sibling = element.injector.get(SiblingDirective);
      expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
        accessor,
      );
      expect(accessor.sibling).toBe(sibling);
      expect(element.nativeElement.value).toBe('initial');
      expect(control.pristine).toBe(true);

      ngMocks.change(element, 'updated');
      expect(control.value).toBe('updated');
      expect(control.dirty).toBe(true);
      expect(control.untouched).toBe(true);
      expect(sibling.events).toEqual([]);

      ngMocks.trigger(element, 'input');
      expect(sibling.events).toEqual(['input']);
    }
  });

  it('keeps the change callback when ngOnInit resolves a private listener', () => {
    @Component({
      selector: 'input[privateControl]',
      template: '',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      viewProviders: [SiblingDirective],
    })
    class PrivateControlComponent
      implements ControlValueAccessor, OnInit
    {
      public sibling?: SiblingDirective;
      public onChange: (value: string) => void = () => undefined;
      public onTouched: () => void = () => undefined;

      public constructor(
        private readonly element: ElementRef,
        private readonly injector: Injector,
        @Optional() @Self() control: NgControl,
      ) {
        if (control) {
          control.valueAccessor = this;
        }
      }

      public ngOnInit(): void {
        this.sibling = this.injector.get(SiblingDirective);
      }

      public registerOnChange = (
        callback: (value: string) => void,
      ) => {
        this.onChange = callback;
      };

      public registerOnTouched = (callback: () => void) => {
        this.onTouched = callback;
      };

      public writeValue = (value: string) => {
        this.element.nativeElement.value = value;
      };
    }

    TestBed.configureTestingModule({
      declarations: [PrivateControlComponent],
    });
    const control = new FormControl('initial');
    MockRender('<input privateControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PrivateControlComponent);
    const accessor = ngMocks.get(element, PrivateControlComponent);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The private provider owns the renderer listener created during initialization.
    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(accessor.sibling!.events).toEqual([]);

    ngMocks.trigger(element, 'input');
    expect(accessor.sibling!.events).toEqual(['input']);
  });

  it('keeps the input listener on the other member of a private multi provider', () => {
    type PrivateParts = [SiblingDirective, WriterDirective];
    const parts = new InjectionToken<PrivateParts>('parts');
    @Component({
      selector: 'input[privateParts]',
      template: '',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      viewProviders: [
        { provide: parts, useClass: SiblingDirective, multi: true },
        { provide: parts, useClass: WriterDirective, multi: true },
      ],
    })
    class PrivatePartsComponent {
      public constructor(
        @Inject(parts) public readonly instances: PrivateParts,
        @Optional() @Self() control: NgControl,
      ) {
        if (control) {
          control.valueAccessor = instances[1];
        }
      }
    }

    TestBed.configureTestingModule({
      declarations: [PrivatePartsComponent],
    });
    const control = new FormControl('initial');
    MockRender('<input privateParts [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PrivatePartsComponent);
    const [sibling, accessor] = ngMocks.get(
      element,
      PrivatePartsComponent,
    ).instances;
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(sibling.events).toEqual([]);

    ngMocks.trigger(element, 'input');
    expect(sibling.events).toEqual(['input']);
  });

  it('keeps the change callback when ngOnInit resolves a multi provider', () => {
    const listeners = new InjectionToken<SiblingDirective[]>(
      'listeners',
    );
    @Directive({
      selector: 'input[lazyMultiControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: listeners,
          useClass: SiblingDirective,
          multi: true,
        },
      ],
    })
    class LazyMultiDirective implements ControlValueAccessor, OnInit {
      public sibling?: SiblingDirective;
      public onChange: (value: string) => void = () => undefined;
      public onTouched: () => void = () => undefined;

      public constructor(
        private readonly element: ElementRef,
        private readonly injector: Injector,
        @Self() control: NgControl,
      ) {
        control.valueAccessor = this;
      }

      public ngOnInit(): void {
        // The multi provider installs its own listener during accessor setup.
        this.sibling = this.injector.get(listeners)[0];
      }

      public registerOnChange = (
        callback: (value: string) => void,
      ) => {
        this.onChange = callback;
      };

      public registerOnTouched = (callback: () => void) => {
        this.onTouched = callback;
      };

      public writeValue = (value: string) => {
        this.element.nativeElement.value = value;
      };
    }

    TestBed.configureTestingModule({
      declarations: [LazyMultiDirective],
      imports: [CommonModule],
    });
    const controls = [
      new FormControl('initial'),
      new FormControl('initial'),
    ];
    MockRender(
      '<input *ngFor="let control of controls" lazyMultiControl [formControl]="control" />',
      { controls },
    );
    const elements = ngMocks.findAll(LazyMultiDirective);
    expect(elements.length).toBe(2);

    // The shared multi factory creates a separate listener for each input.
    for (let index = 0; index < elements.length; index += 1) {
      const element = elements[index];
      const control = controls[index];
      const accessor = ngMocks.get(element, LazyMultiDirective);
      const sibling = element.injector.get(listeners)[0];
      expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
        accessor,
      );
      expect(accessor.sibling).toBe(sibling);
      expect(element.nativeElement.value).toBe('initial');
      expect(control.pristine).toBe(true);

      ngMocks.change(element, 'updated');
      expect(control.value).toBe('updated');
      expect(control.dirty).toBe(true);
      expect(control.untouched).toBe(true);
      expect(sibling.events).toEqual([]);

      ngMocks.trigger(element, 'input');
      expect(sibling.events).toEqual(['input']);
    }
  });

  it('allows a validator to be sealed after registration', () => {
    TestBed.configureTestingModule({
      declarations: [WriterDirective, ValidatorDirective],
    });
    MockRender(
      '<input writerControl rendererValidator [formControl]="control" />',
      {
        control: new FormControl('initial'),
      },
    );
    const validator = ngMocks.findInstance(ValidatorDirective);
    Object.seal(validator);

    expect(() => TestBed.resetTestingModule()).not.toThrow();
    expect(validator.registerOnValidatorChange).toBe(
      ValidatorDirective.prototype.registerOnValidatorChange,
    );
  });

  it('keeps validator events separate when the accessor only writes through the renderer', () => {
    TestBed.configureTestingModule({
      declarations: [WriterDirective, ValidatorDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input writerControl rendererValidator [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(WriterDirective);
    const validator = ngMocks.get(element, ValidatorDirective);

    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe('updated');
    expect(control.untouched).toBe(true);

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(validator.events).toEqual([]);
  });

  it('keeps deferred validator listeners separate from the model callbacks', async () => {
    TestBed.configureTestingModule({
      declarations: [WriterDirective, ValidatorDirective],
      imports: [FormsModule],
    });
    const fixture = MockRender(
      `<form>
        <input writerControl rendererValidator name="inputName" [(ngModel)]="inputValue" />
      </form>`,
      { inputValue: 'initial' },
    );
    // NgForm connects the validator after ngOnChanges has returned.
    await fixture.whenStable();
    const element = ngMocks.find(WriterDirective);
    const model = ngMocks.get(element, NgModel);
    const validator = ngMocks.get(element, ValidatorDirective);

    ngMocks.change(element, 'updated');
    expect(fixture.componentInstance.inputValue).toBe('updated');
    expect(model.untouched).toBe(true);

    ngMocks.touch(element);
    expect(model.touched).toBe(true);
    expect(validator.events).toEqual([]);
  });

  it('keeps validator events separate after replacing a named control', () => {
    TestBed.configureTestingModule({
      declarations: [WriterDirective, ValidatorDirective],
    });
    const form = new FormGroup({ field: new FormControl('initial') });
    const fixture = MockRender(
      `<form [formGroup]="form">
        <input writerControl rendererValidator formControlName="field" />
      </form>`,
      { form },
    );
    const element = ngMocks.find(WriterDirective);
    const validator = ngMocks.get(element, ValidatorDirective);
    const replacement = new FormControl('replacement');
    form.setControl('field', replacement);
    fixture.detectChanges();

    ngMocks.change(element, 'updated');
    expect(replacement.value).toBe('updated');
    expect(replacement.untouched).toBe(true);

    ngMocks.touch(element);
    expect(replacement.touched).toBe(true);
    expect(validator.events).toEqual([]);
  });

  it('dispatches edits through native listeners registered by the selected accessor', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: NativeListenerDirective,
          multi: true,
        },
      ],
      selector: 'input[nativeListener]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class NativeListenerDirective implements ControlValueAccessor {
      public constructor(private readonly element: ElementRef) {}

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        const input = this.element.nativeElement;
        input.addEventListener('input', () =>
          callback(input.value.trim()),
        );
      }

      public registerOnTouched(callback: () => void): void {
        this.element.nativeElement.addEventListener('blur', callback);
      }

      public writeValue(value: string): void {
        this.element.nativeElement.value = value;
      }
    }

    TestBed.configureTestingModule({
      declarations: [NativeListenerDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input nativeListener [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(NativeListenerDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, NativeListenerDirective),
    );

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
  });

  it('restores a preinstalled native method after registering the accessor', () => {
    const prototype = HTMLElement.prototype;
    const original = Object.getOwnPropertyDescriptor(
      prototype,
      'addEventListener',
    );
    const descriptor = {
      configurable: true,
      enumerable: false,
      writable: false,
      value: prototype.addEventListener,
    };
    Object.defineProperty(prototype, 'addEventListener', descriptor);
    try {
      const control = new FormControl('initial');
      MockRender(
        '<input rendererControl [formControl]="control" />',
        { control },
      );
      expect(
        Object.getOwnPropertyDescriptor(
          prototype,
          'addEventListener',
        ),
      ).toEqual(descriptor);
      ngMocks.change('input', ' updated ');
      expect(control.value).toBe('updated');
    } finally {
      if (original) {
        Object.defineProperty(
          prototype,
          'addEventListener',
          original,
        );
      } else {
        delete (prototype as Partial<HTMLElement>).addEventListener;
      }
    }
  });

  it('uses the native listener when the accessor also exposes its callbacks', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: PublicListenerDirective,
          multi: true,
        },
      ],
      selector: 'input[publicListener]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class PublicListenerDirective extends CallbackDirective {
      public blurs = 0;
      public constructor(private readonly element: ElementRef) {
        super();
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
        const input = this.element.nativeElement;
        input.addEventListener('input', () =>
          this.onChange(input.value.trim()),
        );
      }

      public registerOnTouched(callback: () => void): void {
        super.registerOnTouched(callback);
        this.element.nativeElement.addEventListener('blur', () => {
          this.blurs += 1;
          this.onTouched();
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [PublicListenerDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input publicListener [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(PublicListenerDirective);
    const accessor = ngMocks.get(element, PublicListenerDirective);
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(accessor.blurs).toBe(1);

    ngMocks.change(element, ' direct ', 'onChange');
    ngMocks.touch(element, 'onTouched');
    expect(control.value).toBe(' direct ');
    expect(accessor.blurs).toBe(1);
  });

  it('dispatches edits through listeners registered by locked fields on an extensible accessor', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: LockedListenerDirective,
          multi: true,
        },
      ],
      selector: 'input[lockedListener]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class LockedListenerDirective extends CvaDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
        Object.defineProperty(this, 'registerOnChange', {
          value: this.registerOnChange,
        });
        Object.defineProperty(this, 'registerOnTouched', {
          value: this.registerOnTouched,
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [LockedListenerDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input lockedListener [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(LockedListenerDirective);
    const accessor = ngMocks.get(element, LockedListenerDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(Object.isExtensible(accessor)).toBe(true);

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.blurs).toBe(1);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(accessor.blurs).toBe(2);
  });

  it('tracks listeners registered by configurable read-only fields', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: ConfigurableDirective,
          multi: true,
        },
      ],
      selector: 'input[configurableControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ConfigurableDirective extends CvaDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
        // These own fields can be redefined, but assignment is forbidden.
        Object.defineProperty(this, 'registerOnChange', {
          configurable: true,
          value: this.registerOnChange,
        });
        Object.defineProperty(this, 'registerOnTouched', {
          configurable: true,
          value: this.registerOnTouched,
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [ConfigurableDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input configurableControl [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(ConfigurableDirective);
    const accessor = ngMocks.get(element, ConfigurableDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.blurs).toBe(1);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(accessor.blurs).toBe(2);
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnChange'),
    ).toEqual({
      configurable: true,
      enumerable: false,
      value: CvaDirective.prototype.registerOnChange,
      writable: false,
    });
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnTouched'),
    ).toEqual({
      configurable: true,
      enumerable: false,
      value: CvaDirective.prototype.registerOnTouched,
      writable: false,
    });
  });

  it('tracks registrations inherited from a frozen prototype', () => {
    class FrozenPrototypeAccessor extends CvaDirective {
      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        super.registerOnChange(callback);
      }

      public registerOnTouched(callback: () => void): void {
        super.registerOnTouched(callback);
      }
    }

    // Only the local prototype owns the locked methods. The service stays extensible.
    Object.freeze(FrozenPrototypeAccessor.prototype);
    @Directive({
      selector: 'input[frozenPrototype]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          multi: true,
          deps: [ElementRef, Renderer2],
          useFactory: (element: ElementRef, renderer: Renderer2) =>
            new FrozenPrototypeAccessor(element, renderer),
        },
      ],
    })
    class FrozenPrototypeDirective {}

    TestBed.configureTestingModule({
      declarations: [FrozenPrototypeDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input frozenPrototype [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FrozenPrototypeDirective);
    const accessor = ngMocks.get(element, NgControl).valueAccessor;
    if (!(accessor instanceof FrozenPrototypeAccessor)) {
      throw new Error(
        'Expected Angular to select FrozenPrototypeAccessor',
      );
    }
    expect(Object.isExtensible(accessor)).toBe(true);

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(accessor.blurs).toBe(2);
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnChange'),
    ).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(accessor, 'registerOnTouched'),
    ).toBeUndefined();
  });

  it('leaves read-only registration methods on the accessor', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: LockedDirective,
          multi: true,
        },
      ],
      selector: 'input[lockedControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class LockedDirective extends CallbackDirective {
      public constructor() {
        super();
        Object.defineProperty(this, 'registerOnChange', {
          value: this.registerOnChange,
        });
      }
    }

    TestBed.configureTestingModule({
      declarations: [LockedDirective],
    });
    const control = new FormControl('initial');
    MockRender('<input lockedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(LockedDirective);
    ngMocks.change(element, 'updated');
    expect(control.value).toBe('updated');
    expect(
      ngMocks.get(element, LockedDirective).registerOnChange,
    ).toBe(CallbackDirective.prototype.registerOnChange);
  });

  it('leaves an incomplete accessor for Angular to reject', () => {
    @Directive({
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: IncompleteDirective,
          multi: true,
        },
      ],
      selector: 'input[incompleteControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class IncompleteDirective {
      public writeValue(): void {}
    }

    TestBed.configureTestingModule({
      declarations: [IncompleteDirective],
    });
    const control = new FormControl('initial');
    let message = '';
    try {
      MockRender(
        '<input incompleteControl [formControl]="control" />',
        { control },
      );
    } catch (error) {
      message = (error as Error).message;
    } finally {
      // Angular also calls both methods when it disconnects the failed fixture.
      Object.assign(IncompleteDirective.prototype, {
        registerOnChange:
          CallbackDirective.prototype.registerOnChange,
        registerOnTouched:
          CallbackDirective.prototype.registerOnTouched,
      });
    }
    expect(message).toContain('registerOnChange');
  });

  it('reports an unknown callback name without dispatching native events', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(CvaDirective);

    try {
      ngMocks.change(element, 'ignored', 'missingChange');
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        "please ensure it has 'missingChange' method",
      );
    }
    try {
      ngMocks.touch(element, 'missingTouch');
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        "please ensure it has 'missingTouch' method",
      );
    }
    expect(ngMocks.get(element, CvaDirective).blurs).toBe(0);
    expect(control.untouched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe('initial');
  });
});
