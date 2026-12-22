import {
  afterNextRender,
  Directive,
  ElementRef,
  EnvironmentInjector,
  OnDestroy,
  Renderer2,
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
      useExisting: EditorDirective,
      multi: true,
    },
  ],
  selector: 'input[queuedEditor]',
  standalone: false,
})
class EditorDirective implements ControlValueAccessor, OnDestroy {
  public edits = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeInput?: () => void;

  public constructor(
    element: ElementRef,
    renderer: Renderer2,
    injector: EnvironmentInjector,
  ) {
    this.input = element.nativeElement;
    afterNextRender(
      () => {
        this.removeInput = renderer.listen(
          this.input,
          'input',
          () => {
            this.edits += 1;
            this.onChange(this.input.value.trim());
          },
        );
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

  public ngOnDestroy(): void {
    this.removeInput?.();
  }
}

/**
 * Two editors schedule their listeners on the same application queue.
 * The second editor must keep its own listener while the first is pending.
 */
describe('ng-mocks-change:after render queue', () => {
  it('keeps both queued listeners on their own accessors', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const first = new FormControl('first');
    const second = new FormControl('second');
    const fixture = MockRender(
      `<input queuedEditor [formControl]="first" />
       <input queuedEditor [formControl]="second" />`,
      { first, second },
    );
    await fixture.whenStable();
    const editors = ngMocks.findAll(EditorDirective);

    ngMocks.change(editors[1], ' second edit ');
    expect(second.value).toBe('second edit');
    expect(first.pristine).toBe(true);

    ngMocks.change(editors[0], ' first edit ');
    expect(first.value).toBe('first edit');
    expect(ngMocks.get(editors[0], EditorDirective).edits).toBe(1);
    expect(ngMocks.get(editors[1], EditorDirective).edits).toBe(1);
  });
});
