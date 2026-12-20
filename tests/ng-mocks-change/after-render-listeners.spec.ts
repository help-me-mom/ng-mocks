import { CommonModule } from '@angular/common';
import {
  afterNextRender,
  Directive,
  effect,
  ElementRef,
  Injectable,
  Injector,
  OnDestroy,
  OnInit,
  Renderer2,
  signal,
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

@Injectable()
class InputObserver implements OnDestroy {
  public edits = 0;
  private removeInput: () => void = () => undefined;

  public constructor(element: ElementRef, renderer: Renderer2) {
    afterNextRender(() => {
      this.removeInput = renderer.listen(
        element.nativeElement,
        'input',
        () => {
          this.edits += 1;
        },
      );
    });
  }

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

class BaseAccessor implements ControlValueAccessor {
  public edits = 0;
  public blurs = 0;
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
    InputObserver,
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: RenderDirective,
      multi: true,
    },
  ],
  selector: 'input[renderControl]',
  standalone: false,
})
class RenderDirective extends BaseAccessor implements OnDestroy {
  public removeInput: () => void = () => undefined;
  public removeBlur: () => void = () => undefined;

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    public readonly observer: InputObserver,
  ) {
    super(element);
    afterNextRender(() => {
      this.removeInput = renderer.listen(this.input, 'input', () => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
      this.removeBlur = renderer.listen(this.input, 'blur', () => {
        this.blurs += 1;
        this.onTouched();
      });
    });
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
      useExisting: InitDirective,
      multi: true,
    },
  ],
  selector: 'input[initControl]',
  standalone: false,
})
class InitDirective extends BaseAccessor implements OnInit {
  private initialized = false;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
    private readonly injector: Injector,
  ) {
    super(element);
  }

  public ngOnInit(): void {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    // Lifecycle hooks need an explicit injector to create an effect.
    effect(
      onCleanup => {
        const removeInput = this.renderer.listen(
          this.input,
          'input',
          () => {
            this.edits += 1;
            this.onChange(this.input.value.trim());
          },
        );
        const removeBlur = this.renderer.listen(
          this.input,
          'blur',
          () => {
            this.blurs += 1;
            this.onTouched();
          },
        );
        onCleanup(() => {
          removeInput();
          removeBlur();
        });
      },
      { injector: this.injector },
    );
  }
}

@Directive({
  host: { '[hidden]': '!visible()' },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: VisibleDirective,
      multi: true,
    },
  ],
  selector: 'input[visibleControl]',
  standalone: false,
})
class VisibleDirective extends BaseAccessor {
  public readonly visible = signal(false);

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    injector: Injector,
  ) {
    super(element);
    effect(onCleanup => {
      if (!this.visible()) {
        return;
      }
      // Wait until Angular has removed the hidden attribute.
      let removeInput: (() => void) | undefined;
      let removeBlur: (() => void) | undefined;
      const render = afterNextRender(
        () => {
          removeInput = renderer.listen(this.input, 'input', () => {
            this.edits += 1;
            this.onChange(this.input.value.trim());
          });
          removeBlur = renderer.listen(this.input, 'blur', () => {
            this.blurs += 1;
            this.onTouched();
          });
        },
        { injector },
      );
      onCleanup(() => {
        render.destroy();
        removeInput?.();
        removeBlur?.();
      });
    });
  }
}

/**
 * Effects and render callbacks can install listeners after the accessor is created.
 * Compare edits and touches with native events, including through an empty outlet injector.
 * After cleanup, an observer on the same input must not take over the edit.
 */
describe('ng-mocks-change:after render listeners', () => {
  const template = '<input renderControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        RenderDirective,
        InitDirective,
        VisibleDirective,
      ],
      imports: [CommonModule, ReactiveFormsModule],
    });
  });

  it('commits one normalized edit through the listeners installed after render', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const element = ngMocks.find(RenderDirective);
    const accessor = ngMocks.get(element, RenderDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
    expect(accessor.observer.edits).toBe(1);
  });

  it('uses the blur listener installed after render for a pristine touch', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(RenderDirective);

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the registered callback after only the observer remains', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(RenderDirective);
    accessor.removeInput();
    accessor.removeBlur();

    ngMocks.change('input', ' next ');

    expect(control.value).toBe(' next ');
    expect(control.untouched).toBe(true);
    expect(accessor.observer.edits).toBe(0);
    ngMocks.trigger('input', 'input');
    expect(accessor.observer.edits).toBe(1);
  });

  it('uses the effect created with the node injector in ngOnInit', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input initControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(InitDirective);

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('matches native input and blur when an effect schedules the listeners after render', async () => {
    const native = new FormControl('initial', { updateOn: 'blur' });
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      `
        <input visibleControl [formControl]="native" />
        <input visibleControl [formControl]="control" />
      `,
      { native, control },
    );
    await fixture.whenStable();
    const [reference, element] = ngMocks.findAll(VisibleDirective);
    const input: HTMLInputElement = reference.nativeElement;
    const accessor = ngMocks.get(element, VisibleDirective);
    expect(input.hidden).toBe(true);

    ngMocks.get(reference, VisibleDirective).visible.set(true);
    accessor.visible.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(input.hidden).toBe(false);

    input.value = ' next ';
    input.dispatchEvent(new Event('input'));
    expect(native.value).toBe('initial');
    input.dispatchEvent(new Event('blur'));
    expect(native.value).toBe('next');
    expect(native.touched).toBe(true);

    ngMocks.change(element, ' next ');

    expect(control.value).toBe(native.value);
    expect(control.touched).toBe(native.touched);
    expect(control.dirty).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('allows a direct call to the initialization hook outside Angular', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input initControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(InitDirective);

    accessor.ngOnInit();
    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(accessor.edits).toBe(1);
  });

  it('resolves the effect scheduler past an empty outlet injector', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const outlet = Injector.create({ providers: [] });
    const fixture = MockRender(
      `
        <ng-template #body>
          <input initControl [formControl]="control" />
        </ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outlet"
        ></ng-container>
      `,
      { control, outlet },
    );
    await fixture.whenStable();

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(InitDirective).edits).toBe(1);
  });

  it('resolves the render manager past an empty outlet injector', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const outlet = Injector.create({ providers: [] });
    const fixture = MockRender(
      `
        <ng-template #body>
          <input renderControl [formControl]="control" />
        </ng-template>
        <ng-container
          [ngTemplateOutlet]="body"
          [ngTemplateOutletInjector]="outlet"
        ></ng-container>
      `,
      { control, outlet },
    );
    await fixture.whenStable();

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(RenderDirective).edits).toBe(1);
  });
});
