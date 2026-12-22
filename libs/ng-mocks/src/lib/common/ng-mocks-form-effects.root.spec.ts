import {
  Directive,
  effect,
  ElementRef,
  EnvironmentInjector,
  Renderer2,
  ɵEffectScheduler,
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
  selector: 'input[environmentControl]',
  standalone: false,
})
class CvaDirective implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    injector: EnvironmentInjector,
  ) {
    this.input = element.nativeElement;
    effect(
      onCleanup => {
        const remove = renderer.listen(this.input, 'input', () =>
          this.onChange(this.input.value.trim()),
        );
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
    this.input.value = value;
  }
}

/**
 * Angular retains root effects after they run. Each model write used to visit all of them twice.
 * Count visits during a bulk write and check that each input keeps its own listener.
 */
describe('ng-mocks-form-effects:root effects', () => {
  it('keeps queue visits proportional to the number of controls in a bulk write', async () => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
    const controls = new FormArray<FormControl<string | null>>([]);
    const values: string[] = [];
    for (let index = 0; index < 6; index += 1) {
      controls.push(new FormControl('initial'));
      values.push(`value ${index}`);
    }
    const fixture = MockRender(
      `@for (control of controls; track control) {
        <input environmentControl [formControl]="control" />
      }`,
      { controls: controls.controls },
    );
    await fixture.whenStable();

    // Measure synchronous writes separately from Angular's own effect flush.
    const scheduler = TestBed.inject(
      ɵEffectScheduler,
    ) as ɵEffectScheduler & { queues: Map<unknown, Set<unknown>> };
    let queued = 0;
    let visits = 0;
    for (const queue of scheduler.queues.values()) {
      queued += queue.size;
      const iterate = queue[Symbol.iterator].bind(queue);
      spyOn(queue, Symbol.iterator).and.callFake(function* () {
        for (const entry of iterate()) {
          visits += 1;
          yield entry;
        }
        return undefined;
      });
    }
    expect(queued).toBeGreaterThanOrEqual(controls.length);

    controls.setValue(values);
    expect(visits).toBeLessThanOrEqual(controls.length);

    const inputs = ngMocks.findAll('input');
    expect(inputs.length).toBe(controls.length);
    for (let index = 0; index < inputs.length; index += 1) {
      expect(inputs[index].nativeElement.value).toBe(values[index]);
    }
    ngMocks.change(inputs[5], ' next ');
    expect(controls.at(5).value).toBe('next');
    expect(controls.at(4).value).toBe('value 4');
    expect(controls.at(4).pristine).toBe(true);
  });
});
