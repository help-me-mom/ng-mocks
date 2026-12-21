import {
  AfterViewInit,
  Directive,
  ElementRef,
  DestroyRef,
  inject,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { fromEvent, ReplaySubject, Subscription } from 'rxjs';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CallbackDirective,
      multi: true,
    },
  ],
  selector: 'input[callbackControl]',
  standalone: false,
})
class CallbackDirective
  implements ControlValueAccessor, AfterViewInit
{
  private readonly active = new ReplaySubject<HTMLInputElement>(1);
  @Output('ready') public readonly updates =
    this.active.asObservable();
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private readonly destroyRef = inject(DestroyRef);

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

  public async ngAfterViewInit(): Promise<void> {
    this.active.next(this.input);
    await Promise.resolve();
    const blur = fromEvent(this.input, 'blur').subscribe(() => {
      this.onChange(this.input.value.trim());
      this.onTouched();
    });
    this.destroyRef.onDestroy(() => {
      blur.unsubscribe();
    });
  }
}

/**
 * A ReplaySubject can install the observer's preview before subscribe returns.
 * Preserve the observer method and keep the preview separate from direct edits.
 * Check native input, the accessor's blur handler and removal of the preview.
 */
describe('ng-mocks-change:grouped replay output', () => {
  it('keeps a synchronous replay preview separate from the control', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input callbackControl [formControl]="control" />',
      { control },
    );
    const editor = ngMocks.findInstance(CallbackDirective);
    const cleanup = new Subscription();
    const observer = {
      edits: 0,
      next(input: HTMLInputElement) {
        cleanup.add(
          fromEvent(input, 'input').subscribe(() => {
            this.edits += 1;
          }),
        );
      },
    };
    const next = observer.next;
    cleanup.add(editor.updates.subscribe(observer));
    try {
      await fixture.whenStable();
      expect(observer.next).toBe(next);
      ngMocks.change('input', ' next ');
      expect(control.value).toBe(' next ');
      expect(control.touched).toBe(false);
      expect(observer.edits).toBe(0);
      ngMocks.trigger('input', 'input');
      expect(observer.edits).toBe(1);
      ngMocks.touch('input');
      expect(control.value).toBe('next');
      expect(control.touched).toBe(true);
    } finally {
      cleanup.unsubscribe();
    }
    ngMocks.trigger('input', 'input');
    expect(observer.edits).toBe(1);
  });
});
