import {
  Component,
  Directive,
  ElementRef,
  forwardRef,
  NgModule,
  OnDestroy,
  OnInit,
  Renderer2,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[rendererControl]',
})
class CvaDirective implements ControlValueAccessor, OnDestroy {
  private readonly input: HTMLInputElement;
  private removeInput: () => void = () => undefined;
  private removeBlur: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
  ) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.removeInput = this.renderer.listen(this.input, 'input', () =>
      callback(this.input.value.trim()),
    );
  }

  public registerOnTouched(callback: () => void): void {
    this.removeBlur = this.renderer.listen(
      this.input,
      'blur',
      callback,
    );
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
      useExisting: forwardRef(() => FieldDirective),
      multi: true,
    },
  ],
  selector: 'input[fieldControl]',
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

  // The listeners are installed independently of callback registration.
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
  selector: 'target-ng-mocks-change-signal-renderer',
  imports: [FormField, CvaDirective],
  template: '<input rendererControl [formField]="f.name" />',
})
class TargetComponent {
  public readonly model = signal({ name: 'initial' });
  public readonly f = form(this.model);
}

/**
 * FormField can connect an accessor before its input and blur listeners are visible.
 * Check native and renderer listeners, direct callbacks and cleanup across import paths.
 * Configure the wrapper before creating the field so both use the same TestBed injector.
 */
describe('ng-mocks-change:signal-renderer', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ imports: [TargetComponent] }),
  );

  it('passes the edit through the accessor registered by FormField', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const input = ngMocks.find<HTMLInputElement>('input');
    expect(input.nativeElement.value).toBe('initial');

    // Only the renderer listener trims the edit.
    ngMocks.change(input, ' updated ');

    expect(component.model().name).toBe('updated');
    expect(component.f.name().dirty()).toBe(true);
    expect(component.f.name().touched()).toBe(true);
  });

  it('passes edits through a native listener registered by a signal form accessor', () => {
    @Directive({
      selector: 'input[nativeControl]',
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: NativeDirective,
          multi: true,
        },
      ],
    })
    class NativeDirective implements ControlValueAccessor {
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
      imports: [FormField, NativeDirective],
    });
    const render = MockRenderFactory(
      '<input nativeControl [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal('initial');
    const field = TestBed.runInInjectionContext(() => form(model));
    render({ field });
    const input = ngMocks.find(NativeDirective);
    ngMocks.touch(input);
    expect(field().touched()).toBe(true);
    expect(field().dirty()).toBe(false);

    ngMocks.change(input, ' updated ');
    expect(model()).toBe('updated');
    expect(field().dirty()).toBe(true);
  });

  it('uses the locked input registration of a signal form without classic validators', () => {
    @Directive({
      selector: 'input[lockedSignal]',
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: LockedSignalDirective,
          multi: true,
        },
      ],
    })
    class LockedSignalDirective implements ControlValueAccessor {
      public onChange: (value: string) => void = () => undefined;

      public constructor(private readonly element: ElementRef) {
        Object.defineProperty(this, 'registerOnChange', {
          value: this.registerOnChange,
        });
      }

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.onChange = callback;
        const input = this.element.nativeElement;
        input.addEventListener('input', () =>
          this.onChange(input.value.trim()),
        );
      }

      public registerOnTouched(): void {}

      public writeValue(value: string): void {
        this.element.nativeElement.value = value;
      }
    }

    TestBed.configureTestingModule({
      imports: [FormField, LockedSignalDirective],
    });
    const render = MockRenderFactory(
      '<input lockedSignal [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal('initial');
    const field = TestBed.runInInjectionContext(() => form(model));
    render({ field });
    const input = ngMocks.find(LockedSignalDirective);
    ngMocks.change(input, ' updated ');
    expect(model()).toBe('updated');
    ngMocks.change(input, ' direct ', 'onChange');
    expect(model()).toBe(' direct ');
  });

  it('uses the signal form callback after aborting a native listener', () => {
    @Directive({
      selector: 'input[abortableControl]',
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: AbortableDirective,
          multi: true,
        },
      ],
    })
    class AbortableDirective implements ControlValueAccessor {
      public controller!: AbortController;
      public onChange: (value: string) => void = () => undefined;

      public constructor(private readonly element: ElementRef) {}

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.onChange = callback;
        const input = this.element.nativeElement;
        // Vitest can supply Node's AbortSignal. Zone.js needs a DOM EventTarget.
        const frame: HTMLIFrameElement = input.previousElementSibling;
        const view = frame.contentDocument!.defaultView!;
        this.controller = new view.AbortController();
        const stopped = new view.AbortController();
        stopped.abort();
        input.addEventListener(
          'input',
          () => this.onChange('unexpected'),
          { signal: stopped.signal },
        );
        input.addEventListener(
          'input',
          () => this.onChange(input.value.trim()),
          { signal: this.controller.signal },
        );
      }

      public registerOnTouched(): void {}

      public writeValue(value: string): void {
        this.element.nativeElement.value = value;
      }
    }

    TestBed.configureTestingModule({
      imports: [FormField, AbortableDirective],
    });
    const render = MockRenderFactory(
      '<iframe></iframe><input abortableControl [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal('initial');
    const field = TestBed.runInInjectionContext(() => form(model));
    render({ field });
    const input = ngMocks.find(AbortableDirective);
    ngMocks.change(input, ' first ');
    expect(model()).toBe('first');

    ngMocks.get(input, AbortableDirective).controller.abort();
    ngMocks.change(input, ' second ');
    expect(model()).toBe(' second ');
  });

  it('uses the listener installed when the signal field writes its first value', () => {
    @Directive({
      selector: 'input[signalWriter]',
      providers: [
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: SignalWriterDirective,
          multi: true,
        },
      ],
    })
    class SignalWriterDirective
      implements ControlValueAccessor, OnDestroy
    {
      public onChange: (value: string) => void = () => undefined;
      private remove?: () => void;

      public constructor(
        private readonly element: ElementRef,
        private readonly renderer: Renderer2,
      ) {}

      public registerOnChange(
        callback: (value: string) => void,
      ): void {
        this.onChange = callback;
      }

      public registerOnTouched(): void {}

      public writeValue(value: string): void {
        const input = this.element.nativeElement;
        input.value = value;
        if (!this.remove) {
          this.remove = this.renderer.listen(input, 'input', () =>
            this.onChange(input.value.trim()),
          );
        }
      }

      public ngOnDestroy(): void {
        this.remove?.();
      }
    }

    @Component({
      selector: 'target-signal-writer',
      imports: [FormField, SignalWriterDirective],
      template: '<input signalWriter [formField]="field" />',
    })
    class SignalWriterComponent {
      public readonly model = signal('initial');
      public readonly field = form(this.model);
    }

    TestBed.configureTestingModule({
      imports: [SignalWriterComponent],
    });
    const component = MockRender(SignalWriterComponent).point
      .componentInstance;
    const input = ngMocks.find(SignalWriterDirective);
    expect(input.nativeElement.value).toBe('initial');
    ngMocks.change(input, ' updated ');
    expect(component.model()).toBe('updated');
    expect(component.field().dirty()).toBe(true);
  });

  it('reports a pristine blur through the signal field accessor', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;

    ngMocks.touch('input');

    expect(component.model().name).toBe('initial');
    expect(component.f.name().dirty()).toBe(false);
    expect(component.f.name().touched()).toBe(true);
  });
});

@NgModule({
  imports: [FormField, CvaDirective],
  exports: [FormField, CvaDirective],
})
class FieldModule {}

@Component({
  selector: 'target-ng-mocks-change-module-field',
  standalone: false,
  template: '<input rendererControl [formField]="f.name" />',
})
class ModuleFieldComponent {
  public readonly model = signal({ name: 'initial' });
  public readonly f = form(this.model);
}

@NgModule({
  declarations: [ModuleFieldComponent],
  imports: [FormField, CvaDirective],
  exports: [ModuleFieldComponent],
})
class PrivateFieldModule {}

@Component({
  imports: [FieldModule],
  template: '<input rendererControl [formField]="f.name" />',
})
class StandaloneFieldComponent {
  public readonly model = signal({ name: 'initial' });
  public readonly f = form(this.model);
}

describe('ng-mocks-change:direct signal renderer imports', () => {
  it('uses the setup listeners when the accessor methods are fields', () => {
    TestBed.configureTestingModule({
      imports: [FormField, FieldDirective],
    });
    const render = MockRenderFactory(
      '<input fieldControl [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    render({ field: f.name });
    const input = ngMocks.find<HTMLInputElement>('input');
    const accessor = ngMocks.get(input, FieldDirective);
    expect(input.injector.get(NG_VALUE_ACCESSOR)[0]).toBe(accessor);
    expect(input.nativeElement.value).toBe('initial');

    // The listener installed in ngOnInit reports a blur without an edit.
    ngMocks.touch(input);
    expect(accessor.blurs).toBe(1);
    expect(f.name().touched()).toBe(true);
    expect(f.name().dirty()).toBe(false);

    // The constructor listener trims only the model value.
    ngMocks.change(input, ' updated ');
    expect(model().name).toBe('updated');
    expect(input.nativeElement.value).toBe(' updated ');
    expect(f.name().dirty()).toBe(true);
    expect(accessor.blurs).toBe(2);
  });

  it('uses the accessor in a standalone component created directly by TestBed', () => {
    const fixture = TestBed.createComponent(TargetComponent);
    fixture.detectChanges();
    const input = ngMocks.find(fixture, 'input');

    ngMocks.change(input, ' updated ');

    expect(fixture.componentInstance.model().name).toBe('updated');
    expect(fixture.componentInstance.f.name().touched()).toBe(true);
  });

  it('observes a standalone field again after TestBed resets', () => {
    const first = TestBed.createComponent(TargetComponent);
    first.detectChanges();
    TestBed.resetTestingModule();

    const second = TestBed.createComponent(TargetComponent);
    second.detectChanges();
    ngMocks.change(ngMocks.find(second, 'input'), ' again ');

    expect(second.componentInstance.model().name).toBe('again');
    expect(second.componentInstance.f.name().touched()).toBe(true);
    expect(first.componentInstance.model().name).toBe('initial');
  });

  it('uses the overridden template on a directly created component', () => {
    TestBed.overrideComponent(TargetComponent, {
      set: {
        template:
          '<input id="override" rendererControl [formField]="f.name" />',
      },
    });
    const fixture = TestBed.createComponent(TargetComponent);
    fixture.detectChanges();

    ngMocks.change(ngMocks.find(fixture, '#override'), ' updated ');

    expect(fixture.componentInstance.model().name).toBe('updated');
    expect(fixture.componentInstance.f.name().touched()).toBe(true);
  });

  it('follows a module imported by a standalone component', () => {
    TestBed.configureTestingModule({
      imports: [StandaloneFieldComponent],
    });
    const component = MockRender(StandaloneFieldComponent).point
      .componentInstance;

    ngMocks.change('input', ' updated ');

    expect(component.model().name).toBe('updated');
    expect(component.f.name().touched()).toBe(true);
  });

  it('uses the directives added by a module override', () => {
    @NgModule({})
    class EmptyModule {}

    TestBed.configureTestingModule({ imports: [EmptyModule] });
    TestBed.overrideModule(EmptyModule, {
      add: {
        imports: [FormField, CvaDirective],
        exports: [FormField, CvaDirective],
      },
    });
    const render = MockRenderFactory(
      '<input rendererControl [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    render({ field: f.name });

    ngMocks.change('input', ' updated ');

    expect(model().name).toBe('updated');
    expect(f.name().touched()).toBe(true);
  });

  it('uses the accessor when the test imports both directives directly', () => {
    TestBed.configureTestingModule({
      imports: [FormField, CvaDirective],
    });
    // The field is a callable value. Keep its identity in the wrapper.
    const render = MockRenderFactory(
      '<input rendererControl [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    render({ field: f.name });

    ngMocks.change('input', ' updated ');

    expect(model().name).toBe('updated');
    expect(f.name().touched()).toBe(true);
  });

  it('uses the accessor when a module exports both standalone directives', () => {
    TestBed.configureTestingModule({ imports: [FieldModule] });
    const render = MockRenderFactory(
      '<input rendererControl [formField]="field" />',
      ['field'],
      { configureTestBed: true, valueKeys: ['field'] },
    );
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    render({ field: f.name });

    ngMocks.change('input', ' updated ');

    expect(model().name).toBe('updated');
    expect(f.name().touched()).toBe(true);
  });

  it('uses the accessor inside a module that keeps its directive imports private', () => {
    TestBed.configureTestingModule({ imports: [PrivateFieldModule] });
    const component = MockRender(ModuleFieldComponent).point
      .componentInstance;

    ngMocks.change('input', ' updated ');

    expect(component.model().name).toBe('updated');
    expect(component.f.name().touched()).toBe(true);
  });
});
