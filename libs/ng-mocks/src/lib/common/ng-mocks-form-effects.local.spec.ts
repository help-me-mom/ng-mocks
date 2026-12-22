import {
  afterNextRender,
  AfterRenderRef,
  Directive,
  effect,
  ElementRef,
  Injector,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormArray,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { ngMocks } from '../mock-helper/mock-helper';
import { MockRender } from '../mock-render/mock-render';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[localControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor, OnDestroy {
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private pending?: AfterRenderRef;
  private removeBlur?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
    private readonly injector: Injector,
  ) {
    this.input = element.nativeElement;
    effect(onCleanup => {
      const remove = renderer.listen(this.input, 'input', () =>
        this.onChange(this.input.value.trim()),
      );
      onCleanup(remove);
    });
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.pending?.destroy();
    this.pending = afterNextRender(
      () => {
        this.pending = undefined;
        this.input.value = value;
        this.removeBlur?.();
        this.removeBlur = this.renderer.listen(
          this.input,
          'blur',
          () => {
            this.blurs += 1;
            this.onTouched();
          },
        );
      },
      { injector: this.injector },
    );
  }

  public ngOnDestroy(): void {
    this.removeBlur?.();
  }
}

/**
 * Sibling controls share a view. Rescanning its effects for each write made bulk edits slow.
 * Count visits during an update and check that replacing a pending write keeps the right listener.
 */
describe('ng-mocks-form-effects:local effects', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('keeps queue visits proportional to the number of sibling controls in a bulk write', async () => {
    const controls = new FormArray<FormControl<string | null>>([]);
    const values: string[] = [];
    // Sibling inputs share a view. An @for block would give each input its own queues.
    let template = '';
    for (let index = 0; index < 6; index += 1) {
      controls.push(new FormControl('initial'));
      values.push(`value ${index}`);
      template += `<input localControl [formControl]="controls[${index}]" />`;
    }
    const fixture = MockRender(template, {
      controls: controls.controls,
    });
    await fixture.whenStable();
    const inputs = ngMocks.findAll('input');
    const injector = inputs[0].injector as Injector & {
      _lView: { 23: Set<unknown>; 25: unknown[] };
    };
    const effects = injector._lView[23];
    const sequences = injector._lView[25];
    expect(effects.size).toBeGreaterThanOrEqual(controls.length);
    expect(sequences.length).toBe(0);

    // Count synchronous reads before Angular flushes the view.
    let effectVisits = 0;
    let sequenceVisits = 0;
    const iterate = effects[Symbol.iterator].bind(effects);
    spyOn(effects, Symbol.iterator).and.callFake(function* () {
      for (const effect of iterate()) {
        effectVisits += 1;
        yield effect;
      }
      return undefined;
    });
    spyOn(sequences, Symbol.iterator).and.callFake(function* () {
      for (let index = 0; index < sequences.length; index += 1) {
        sequenceVisits += 1;
        yield sequences[index];
      }
      return undefined;
    });

    controls.setValue(values);
    expect(sequences.length).toBe(controls.length);
    expect(effectVisits).toBeLessThanOrEqual(controls.length);
    expect(sequenceVisits).toBeLessThanOrEqual(controls.length);

    fixture.detectChanges();
    await fixture.whenStable();
    for (let index = 0; index < inputs.length; index += 1) {
      expect(inputs[index].nativeElement.value).toBe(values[index]);
    }
    ngMocks.change(inputs[5], ' next ');
    expect(controls.at(5).value).toBe('next');
    expect(controls.at(4).value).toBe('value 4');
    expect(controls.at(4).pristine).toBe(true);
  });

  it('keeps the blur listener when a second write replaces a pending callback', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input localControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();

    // Both writes happen before Angular can flush the first callback.
    control.setValue('first');
    control.setValue('second');
    fixture.detectChanges();
    await fixture.whenStable();
    const input = ngMocks.find(CvaDirective);
    expect(input.nativeElement.value).toBe('second');

    ngMocks.change(input, ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(ngMocks.get(input, CvaDirective).blurs).toBe(1);
  });
});
