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
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    MockRender(
      '<input fieldControl [formField]="field" />',
      { field: f.name },
      { valueKeys: ['field'] },
    );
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
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    MockRender(
      '<input rendererControl [formField]="field" />',
      { field: f.name },
      { valueKeys: ['field'] },
    );

    ngMocks.change('input', ' updated ');

    expect(model().name).toBe('updated');
    expect(f.name().touched()).toBe(true);
  });

  it('uses the accessor when the test imports both directives directly', () => {
    TestBed.configureTestingModule({
      imports: [FormField, CvaDirective],
    });
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    // The field is a callable value. Keep its identity in the wrapper.
    MockRender(
      '<input rendererControl [formField]="field" />',
      { field: f.name },
      { valueKeys: ['field'] },
    );

    ngMocks.change('input', ' updated ');

    expect(model().name).toBe('updated');
    expect(f.name().touched()).toBe(true);
  });

  it('uses the accessor when a module exports both standalone directives', () => {
    TestBed.configureTestingModule({ imports: [FieldModule] });
    const model = signal({ name: 'initial' });
    const f = TestBed.runInInjectionContext(() => form(model));
    MockRender(
      '<input rendererControl [formField]="field" />',
      { field: f.name },
      { valueKeys: ['field'] },
    );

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
