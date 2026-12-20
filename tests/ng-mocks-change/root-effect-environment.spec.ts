import {
  afterNextRender,
  Directive,
  effect,
  ElementRef,
  EnvironmentInjector,
  OnDestroy,
  Renderer2,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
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
  selector: 'input[environmentControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor, OnDestroy {
  public blurs = 0;
  public readonly model = signal('');
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  public removeInput?: () => void;

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    injector: EnvironmentInjector,
  ) {
    this.input = element.nativeElement;
    // Both listeners are registered outside the accessor's view.
    afterNextRender(
      () => {
        this.removeInput = renderer.listen(
          this.input,
          'input',
          () => {
            this.onChange(this.input.value.trim());
          },
        );
      },
      { injector },
    );
    effect(
      onCleanup => {
        const remove = renderer.listen(this.input, 'blur', () => {
          this.blurs += 1;
          this.onTouched();
        });
        onCleanup(remove);
      },
      { injector },
    );
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.model.set(value);
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput?.();
  }
}

/**
 * An environment injector can schedule input and blur handlers outside the accessor's view.
 * Check the edit after rendering and the touch through the effect.
 * A model write that reruns an existing observer must leave it separate from the accessor.
 */
describe('ng-mocks-change:environment injector listeners', () => {
  const template =
    '<input environmentControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the edit installed after the next render', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(template, { control });
    await fixture.whenStable();

    ngMocks.change('input', ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.findInstance(CvaDirective).blurs).toBe(1);
  });

  it('uses the blur installed by the effect', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();

    ngMocks.touch('input');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.findInstance(CvaDirective).blurs).toBe(1);
  });

  it('keeps an existing observer separate when a model write schedules it again', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(template, { control });
    await fixture.whenStable();
    const element = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(element, CvaDirective);
    accessor.removeInput?.();

    // The observer listens on the same host but never edits the control.
    const renderer = element.injector.get(Renderer2);
    let edits = 0;
    effect(
      onCleanup => {
        if (accessor.model() === 'observed') {
          const remove = renderer.listen(
            element.nativeElement,
            'input',
            () => {
              edits += 1;
            },
          );
          onCleanup(remove);
        }
      },
      { injector: TestBed.inject(EnvironmentInjector) },
    );
    fixture.detectChanges();
    await fixture.whenStable();

    control.setValue('observed');
    fixture.detectChanges();
    await fixture.whenStable();
    ngMocks.trigger(element, 'input');
    expect(edits).toBe(1);
    expect(control.value).toBe('observed');

    ngMocks.change(element, ' next ');
    expect(control.value).toBe(' next ');
    expect(control.untouched).toBe(true);
    expect(edits).toBe(1);
  });
});
