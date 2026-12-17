import { CommonModule } from '@angular/common';
import {
  Directive,
  ElementRef,
  InjectionToken,
  Injector,
  OnDestroy,
  OnInit,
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

import { MockRender, ngMocks } from 'ng-mocks';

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
