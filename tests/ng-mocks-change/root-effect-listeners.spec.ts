import {
  Directive,
  effect,
  ElementRef,
  EnvironmentInjector,
  Injector,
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

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[rootControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor {
  public readonly listening = signal(true);
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    environment: EnvironmentInjector,
    injector: Injector,
  ) {
    this.input = element.nativeElement;
    // The environment injector schedules the effect outside the view.
    effect(
      onCleanup => {
        if (this.listening()) {
          const remove = renderer.listen(this.input, 'input', () => {
            this.edits += 1;
            this.onChange(this.input.value.trim());
          });
          onCleanup(remove);
        }
      },
      { injector: environment },
    );

    // Angular 19 can also schedule a root effect with the node injector.
    const options = { injector, forceRoot: true } as const;
    effect(onCleanup => {
      const remove = renderer.listen(this.input, 'blur', () => {
        this.blurs += 1;
        this.onTouched();
      });
      onCleanup(remove);
    }, options);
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

/**
 * Root effects can install input and blur listeners outside the component view.
 * Check a single trimmed edit, a pristine touch and callback fallback during cleanup.
 * Reinstalling the effect's input listener must restore trimming.
 */
describe('ng-mocks-change:root effect listeners', () => {
  const template = '<input rootControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits the normalized edit on blur', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(element.nativeElement.value).toBe('initial');

    ngMocks.change(element, ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(control.dirty).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('touches the accessor without editing it', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });

  it('follows the input listener through cleanup and reinstallation', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(CvaDirective);
    accessor.listening.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    // The registered callback receives the original input after cleanup.
    ngMocks.change('input', ' first ');
    expect(control.value).toBe(' first ');
    expect(control.untouched).toBe(true);
    expect(accessor.edits).toBe(0);

    accessor.listening.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    ngMocks.change('input', ' second ');
    expect(control.value).toBe('second');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
  });
});
