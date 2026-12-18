import {
  AfterContentInit,
  AfterViewInit,
  Component,
  Directive,
  ElementRef,
  forwardRef,
  Inject,
  InjectionToken,
  OnDestroy,
  OnInit,
  Provider,
  Renderer2,
  Self,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: PersistentDirective,
      multi: true,
    },
  ],
  selector: 'input[persistentControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PersistentDirective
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

  // Angular can replace the callbacks while the same listeners stay active.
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
    this.removeInput();
    this.removeBlur();
  }
}

@Directive({
  providers: [
    [
      {
        provide: NG_VALUE_ACCESSOR,
        useExisting: forwardRef(() => FieldDirective),
        multi: true,
      },
    ],
  ],
  selector: 'input[fieldControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class FieldDirective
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

  // These functions exist only on the accessor instance.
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

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ViewInitDirective,
      multi: true,
    },
  ],
  selector: 'input[viewInitControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ViewInitDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  public ngAfterViewInit(): void {
    this.removeInput = this.renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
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
    this.removeInput();
    this.removeBlur();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ContentInitDirective,
      multi: true,
    },
  ],
  selector: 'input[contentInitControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ContentInitDirective
  implements ControlValueAccessor, AfterContentInit, OnDestroy
{
  public blurs = 0;
  private readonly input: HTMLInputElement;
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  public ngAfterContentInit(): void {
    this.removeInput = this.renderer.listen(this.input, 'input', () =>
      this.onChange(this.input.value.trim()),
    );
    this.removeBlur = this.renderer.listen(this.input, 'blur', () => {
      this.blurs += 1;
      this.onTouched();
    });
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
    this.removeInput();
    this.removeBlur();
  }
}

describe('ng-mocks-change:renderer setup', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PersistentDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('keeps the input listener from the constructor when the control changes', () => {
    const original = new FormControl('original');
    const fixture = MockRender(
      '<input persistentControl [formControl]="control" />',
      { control: original },
    );
    const element = ngMocks.find(PersistentDirective);
    const accessor = ngMocks.get(element, PersistentDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    const replacement = new FormControl('replacement', {
      updateOn: 'blur',
    });
    fixture.componentInstance.control = replacement;
    fixture.detectChanges();
    expect(element.nativeElement.value).toBe('replacement');

    // The listener trims the model value and leaves the input text intact.
    ngMocks.change(element, ' updated ');

    expect(replacement.value).toBe('updated');
    expect(replacement.dirty).toBe(true);
    expect(replacement.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
    expect(original.value).toBe('original');
    expect(original.untouched).toBe(true);
  });

  it('keeps the constructor listener when a factory returns the accessor', () => {
    let removeKeydown: () => void = () => undefined;
    TestBed.overrideDirective(PersistentDirective, {
      set: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            multi: true,
            deps: [PersistentDirective, ElementRef, Renderer2],
            useFactory: (
              accessor: PersistentDirective,
              element: ElementRef,
              renderer: Renderer2,
            ) => {
              removeKeydown = renderer.listen(
                element.nativeElement,
                'keydown',
                () => undefined,
              );
              return accessor;
            },
          },
        ],
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(
      '<input persistentControl [formControl]="control" />',
      {
        control,
      },
    );
    const element = ngMocks.find(PersistentDirective);
    const accessor = ngMocks.get(element, PersistentDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The accessor installed its input listener before the factory ran.
    ngMocks.change(element, ' updated ');
    removeKeydown();

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('preserves metadata on the initialization method of the selected accessor', () => {
    const prototype = PersistentDirective.prototype;
    const original = prototype.ngOnInit;
    const marker = {};
    prototype.ngOnInit = Object.assign(
      function (this: PersistentDirective) {
        original.call(this);
      },
      { marker },
    );
    try {
      MockRender(
        '<input persistentControl [formControl]="control" />',
        {
          control: new FormControl('initial'),
        },
      );
      const accessor = ngMocks.findInstance(PersistentDirective);
      const property = Object.getOwnPropertyDescriptor(
        accessor.ngOnInit,
        'marker',
      );
      expect(property && property.value).toBe(marker);
    } finally {
      TestBed.resetTestingModule();
      prototype.ngOnInit = original;
    }
  });

  it('preserves the arguments and return value of an unrelated component hook', () => {
    @Component({
      selector: 'reload-page',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template:
        '<button (click)="previous = ngOnInit(true)">Reload</button>',
    })
    class PageComponent implements OnInit {
      public forced = false;
      public previous = true;

      public ngOnInit(force = false): boolean {
        const previous = this.forced;
        this.forced = force;
        return previous;
      }
    }

    TestBed.configureTestingModule({ declarations: [PageComponent] });
    const component =
      MockRender(PageComponent).point.componentInstance;
    expect(component.forced).toBe(false);

    // The template calls the hook with an argument after Angular initializes the component.
    ngMocks.click('button');

    expect(component.forced).toBe(true);
    expect(component.previous).toBe(false);
  });

  it('lets an unrelated component reuse its initialization hook as a callback', () => {
    let calls = 0;
    @Component({
      selector: 'reload-page',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
    })
    class PageComponent implements OnInit {
      public ngOnInit(this: void): void {
        calls += 1;
      }
    }

    TestBed.configureTestingModule({ declarations: [PageComponent] });
    const original = PageComponent.prototype.ngOnInit;
    const reload =
      MockRender(PageComponent).point.componentInstance.ngOnInit;
    expect(calls).toBe(1);
    expect(reload).toBe(original);

    // The callback runs without the component as its receiver.
    reload();

    expect(calls).toBe(2);
  });

  it('lets a value accessor reuse its initialization hook as a callback', () => {
    let calls = 0;
    @Directive({
      selector: 'input[reloadControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ReloadDirective implements ControlValueAccessor, OnInit {
      public ngOnInit(this: void): void {
        calls += 1;
      }

      public registerOnChange(): void {}
      public registerOnTouched(): void {}
      public writeValue(): void {}
    }

    TestBed.configureTestingModule({
      declarations: [ReloadDirective],
    });
    MockRender('<input reloadControl />');
    const reload = ngMocks.findInstance(ReloadDirective).ngOnInit;
    expect(calls).toBe(1);

    // Calling a detached hook has no accessor instance to observe.
    reload();

    expect(calls).toBe(2);
  });

  it('touches the control through the blur listener installed in ngOnInit', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input persistentControl [formControl]="control" />',
      {
        control,
      },
    );
    const element = ngMocks.find(PersistentDirective);

    ngMocks.touch(element);

    expect(ngMocks.get(element, PersistentDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});

describe('ng-mocks-change:accessor fields and view initialization', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [FieldDirective, ViewInitDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the constructor listener when the accessor methods are fields', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input fieldControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FieldDirective);
    const accessor = ngMocks.get(element, FieldDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The listener trims the edit. Blur commits it.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('uses the field accessor selected by a directive override', () => {
    @Directive({
      selector: 'input[overriddenControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class OverriddenDirective extends FieldDirective {
      // The ES5 compiler can lose the inherited constructor dependencies.
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [OverriddenDirective],
    });
    TestBed.overrideDirective(OverriddenDirective, {
      add: {
        providers: [
          {
            provide: NG_VALUE_ACCESSOR,
            useExisting: OverriddenDirective,
            multi: true,
          },
        ],
      },
    });
    const control = new FormControl('initial');
    MockRender(
      '<input overriddenControl [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(OverriddenDirective);
    const accessor = ngMocks.get(element, OverriddenDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
  });

  it('uses the ngOnInit blur listener when the accessor methods are fields', () => {
    const control = new FormControl('initial');
    MockRender('<input fieldControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(FieldDirective);

    ngMocks.touch(element);

    expect(ngMocks.get(element, FieldDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });

  it('commits an edit through the listeners installed in ngAfterContentInit', () => {
    TestBed.configureTestingModule({
      declarations: [ContentInitDirective],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(
      '<input contentInitControl [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(ContentInitDirective);
    const accessor = ngMocks.get(element, ContentInitDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The input listener trims the model value. Blur commits it.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit through the listeners installed in ngAfterViewInit', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input viewInitControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ViewInitDirective);
    const accessor = ngMocks.get(element, ViewInitDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('touches the control through the blur listener installed in ngAfterViewInit', () => {
    const control = new FormControl('initial');
    MockRender('<input viewInitControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ViewInitDirective);

    ngMocks.touch(element);

    expect(ngMocks.get(element, ViewInitDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});

describe('ng-mocks-change:custom NgControl', () => {
  @Directive({
    selector: 'input[customControl]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      {
        provide: NgControl,
        useExisting: forwardRef(() => CustomControlDirective),
      },
    ],
  })
  class CustomControlDirective {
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
        this.viewToModelUpdate(value),
      );
      this.valueAccessor.registerOnTouched(() =>
        this.control.markAsTouched(),
      );
    }

    public get touched(): boolean {
      return this.control.touched;
    }

    public get value(): string | null {
      return this.control.value;
    }

    public viewToModelUpdate(value: string): void {
      this.control.setValue(value);
    }
  }

  it('uses the field accessor listeners without a built-in forms directive', () => {
    TestBed.configureTestingModule({
      declarations: [FieldDirective, CustomControlDirective],
    });
    MockRender('<input fieldControl customControl />');
    const element = ngMocks.find(FieldDirective);
    const accessor = ngMocks.get(element, FieldDirective);
    const control = ngMocks.get(element, CustomControlDirective);
    expect<object>(ngMocks.get(element, NgControl)).toBe(control);
    expect(control.valueAccessor).toBe(accessor);
    expect(element.nativeElement.value).toBe('initial');

    // The constructor listener trims the edit. The ngOnInit listener reports each blur.
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');
    expect(accessor.blurs).toBe(1);

    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe(' updated ');
    expect(accessor.blurs).toBe(2);
  });

  it('uses the field accessor listeners when a class provider supplies NgControl', () => {
    // The control class is only a provider. Neither directive extends NgControl.
    @Directive({
      selector: 'input[providedControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useClass: CustomControlDirective },
      ],
    })
    class ProvidedControlDirective {}

    TestBed.configureTestingModule({
      declarations: [FieldDirective, ProvidedControlDirective],
    });
    MockRender('<input fieldControl providedControl />');
    const element = ngMocks.find(FieldDirective);
    const accessor = ngMocks.get(element, FieldDirective);
    const control = ngMocks.get(element, NgControl);
    expect(control.valueAccessor).toBe(accessor);
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');
    expect(accessor.blurs).toBe(1);

    // Only the input listener trims the model value.
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe(' updated ');
    expect(accessor.blurs).toBe(2);
  });

  it('uses the field accessor listeners when another directive provides both form tokens', () => {
    @Directive({
      selector: 'input[formProviders]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: NgControl, useClass: CustomControlDirective },
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: FieldDirective,
          multi: true,
        },
      ],
    })
    class FormProvidersDirective {}

    TestBed.configureTestingModule({
      declarations: [FieldDirective, FormProvidersDirective],
    });
    // The accessor has no providers or prototype methods that identify it as a CVA.
    TestBed.overrideDirective(FieldDirective, {
      set: { providers: undefined },
    });
    MockRender('<input fieldControl formProviders />');
    const element = ngMocks.find(FieldDirective);
    const accessor = ngMocks.get(element, FieldDirective);
    const control = ngMocks.get(element, NgControl);
    expect(control.valueAccessor).toBe(accessor);
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');
    expect(accessor.blurs).toBe(1);

    // The constructor listener trims the edit. The ngOnInit listener reports each blur.
    ngMocks.change(element, ' updated ');
    expect(control.value).toBe('updated');
    expect(element.nativeElement.value).toBe(' updated ');
    expect(accessor.blurs).toBe(2);
  });
});

describe('ng-mocks-change:direct accessor registration', () => {
  @Directive({
    selector: 'input[manualControl]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  })
  class ManualDirective extends FieldDirective {
    public constructor(
      element: ElementRef,
      renderer: Renderer2,
      @Self() control: NgControl,
    ) {
      super(element, renderer);
      // Register directly so the accessor can inject its own NgControl.
      control.valueAccessor = this;
    }
  }

  it('commits an edit through a field accessor registered on NgControl', () => {
    TestBed.configureTestingModule({
      declarations: [ManualDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input manualControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ManualDirective);
    const accessor = ngMocks.get(element, ManualDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The constructor listener trims the edit. The ngOnInit listener commits it once.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });
});

describe('ng-mocks-change:forwarded accessor token', () => {
  beforeEach(() => {
    // Declaring the base directive could hide a missed listener in its inherited ngOnInit.
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
    });
  });

  it('commits an edit through the field accessor with a forwarded token', () => {
    @Directive({
      providers: [
        {
          provide: forwardRef(() => NG_VALUE_ACCESSOR),
          useExisting: forwardRef(() => ForwardedDirective),
          multi: true,
        },
      ],
      selector: 'input[forwardedControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ForwardedDirective extends FieldDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [ForwardedDirective],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input forwardedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ForwardedDirective);
    const accessor = ngMocks.get(element, ForwardedDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // Only the input listener trims the edit. Blur commits it.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit when compiled directive metadata supplies the accessor', () => {
    @Directive({
      selector: 'input[compiledControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class CompiledDirective extends FieldDirective {
      // Compiled libraries store the provider in the static decorator arguments.
      public static decorators = [
        {
          type: Directive,
          args: [
            {
              selector: 'input[compiledControl]',
              standalone: false,
              providers: [
                {
                  provide: forwardRef(() => NG_VALUE_ACCESSOR),
                  useExisting: forwardRef(() => CompiledDirective),
                  multi: true,
                },
              ],
            },
          ],
        },
      ];

      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [CompiledDirective],
    });
    // Let TestBed compile the static metadata without overriding the provider.
    TestBed.overrideDirective(CompiledDirective, {
      set: { selector: 'input[compiledControl]' },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input compiledControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(CompiledDirective);
    const accessor = ngMocks.get(element, CompiledDirective);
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

  it('commits an edit when the forwarded token aliases a local provider', () => {
    const ACCESSOR = new InjectionToken<ControlValueAccessor>(
      'accessor',
    );
    @Directive({
      providers: [
        [
          {
            provide: ACCESSOR,
            useExisting: forwardRef(() => AliasedFieldDirective),
          },
        ],
        {
          provide: forwardRef(() => NG_VALUE_ACCESSOR),
          useExisting: ACCESSOR,
          multi: true,
        },
      ],
      selector: 'input[aliasedControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class AliasedFieldDirective extends FieldDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [AliasedFieldDirective],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input aliasedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(AliasedFieldDirective);
    const accessor = ngMocks.get(element, AliasedFieldDirective);
    expect(element.injector.get(ACCESSOR)).toBe(accessor);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The input listener trims the edit. The blur listener commits it once.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit when forwardRef wraps the entire accessor provider', () => {
    @Directive({
      providers: [
        forwardRef(() => ({
          provide: NG_VALUE_ACCESSOR,
          useExisting: ForwardedRecipeDirective,
          multi: true,
        })),
      ],
      selector: 'input[forwardedControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ForwardedRecipeDirective extends FieldDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [ForwardedRecipeDirective],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender('<input forwardedControl [formControl]="control" />', {
      control,
    });
    const element = ngMocks.find(ForwardedRecipeDirective);
    const accessor = ngMocks.get(element, ForwardedRecipeDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    // The input listener trims the edit before the blur listener commits it.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
  });

  it('commits an edit when a getter supplies the accessor token', () => {
    let reads = 0;
    @Directive({
      providers: [
        {
          get provide() {
            reads += 1;
            return NG_VALUE_ACCESSOR;
          },
          useExisting: forwardRef(() => TokenGetterDirective),
          multi: true,
        },
      ],
      selector: 'input[tokenGetterControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class TokenGetterDirective extends FieldDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [TokenGetterDirective],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(
      '<input tokenGetterControl [formControl]="control" />',
      {
        control,
      },
    );
    const element = ngMocks.find(TokenGetterDirective);
    const accessor = ngMocks.get(element, TokenGetterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');
    const registeredReads = reads;

    // The input listener trims the edit. Blur commits it without reading the token again.
    ngMocks.change(element, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
    expect(reads).toBe(registeredReads);
  });

  it('uses the blur listener when a getter supplies the accessor provider', () => {
    let reads = 0;
    const providers: Provider[] = [];
    Object.defineProperty(providers, 0, {
      get: () => {
        reads += 1;
        return {
          provide: NG_VALUE_ACCESSOR,
          useExisting: ListGetterDirective,
          multi: true,
        };
      },
    });
    @Directive({
      providers,
      selector: 'input[listGetterControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ListGetterDirective extends FieldDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [ListGetterDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input listGetterControl [formControl]="control" />',
      {
        control,
      },
    );
    const element = ngMocks.find(ListGetterDirective);
    const accessor = ngMocks.get(element, ListGetterDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    const registeredReads = reads;

    // A touch must use the listener installed in ngOnInit and leave the input pristine.
    ngMocks.touch(element);

    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(reads).toBe(registeredReads);
  });

  it('uses the blur listener when a directive override forwards the token', () => {
    @Directive({
      selector: 'input[overriddenControl]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ForwardedOverrideDirective extends FieldDirective {
      public constructor(element: ElementRef, renderer: Renderer2) {
        super(element, renderer);
      }
    }

    TestBed.configureTestingModule({
      declarations: [ForwardedOverrideDirective],
    });
    TestBed.overrideDirective(ForwardedOverrideDirective, {
      add: {
        providers: [
          {
            provide: forwardRef(() => NG_VALUE_ACCESSOR),
            useExisting: ForwardedOverrideDirective,
            multi: true,
          },
        ],
      },
    });
    const control = new FormControl('initial');
    MockRender(
      '<input overriddenControl [formControl]="control" />',
      { control },
    );
    const element = ngMocks.find(ForwardedOverrideDirective);
    const accessor = ngMocks.get(element, ForwardedOverrideDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    ngMocks.touch(element);

    expect(accessor.blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});

describe('ng-mocks-change:kept renderer setup', () => {
  beforeEach(() =>
    MockBuilder()
      .keep(PersistentDirective, { rootDependencies: 'keep' })
      .keep(ReactiveFormsModule),
  );

  it('keeps the input listener when MockBuilder wraps the factory', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input persistentControl [formControl]="control" />',
      { control },
    );

    ngMocks.change(PersistentDirective, ' updated ');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
  });
});

describe('ng-mocks-change:kept field accessor', () => {
  beforeEach(() =>
    MockBuilder()
      .keep(FieldDirective, { rootDependencies: 'keep' })
      .keep(ReactiveFormsModule),
  );

  it('uses the constructor listener again after flushing TestBed', () => {
    const first = new FormControl('initial');
    MockRender('<input fieldControl [formControl]="control" />', {
      control: first,
    });
    ngMocks.change(FieldDirective, ' first ');
    expect(first.value).toBe('first');

    // A different template creates a fresh view with the new injector's factory.
    ngMocks.flushTestBed();
    const second = new FormControl('initial');
    MockRender(
      '<input id="second" fieldControl [formControl]="control" />',
      { control: second },
    );
    const element = ngMocks.find('#second');

    ngMocks.change(element, ' updated ');

    expect(second.value).toBe('updated');
    expect(second.touched).toBe(true);
    expect(ngMocks.get(element, FieldDirective).blurs).toBe(1);
    expect(element.nativeElement.value).toBe(' updated ');
    expect(first.value).toBe('first');
  });
});
