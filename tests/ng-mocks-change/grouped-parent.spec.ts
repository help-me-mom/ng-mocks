import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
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
import { BehaviorSubject, fromEvent, Subscription } from 'rxjs';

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
  @Output() public readonly ready =
    new EventEmitter<HTMLInputElement>();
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
    await Promise.resolve();
    const active = new BehaviorSubject(this.input);
    const ready = active.subscribe(input => this.ready.emit(input));
    const blur = fromEvent(this.input, 'blur').subscribe(() => {
      this.onChange(this.input.value.trim());
      this.onTouched();
    });
    this.destroyRef.onDestroy(() => {
      ready.unsubscribe();
      blur.unsubscribe();
    });
  }
}

/**
 * A BehaviorSubject emits the input to the parent while the accessor subscribes.
 * Check that a direct edit skips the parent's preview and a native input reaches it.
 * The accessor must still trim the value on blur.
 */
describe('ng-mocks-change:grouped parent', () => {
  it('keeps the parent preview separate from the control cleanup', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const cleanup = new Subscription();
    let edits = 0;
    const fixture = MockRender(
      '<input callbackControl (ready)="observe($event)" [formControl]="control" />',
      {
        control,
        observe: (input: HTMLInputElement) =>
          cleanup.add(
            fromEvent(input, 'input').subscribe(() => {
              edits += 1;
            }),
          ),
      },
    );
    try {
      await fixture.whenStable();
      ngMocks.change('input', ' next ');
      expect(control.value).toBe(' next ');
      expect(control.touched).toBe(false);
      expect(edits).toBe(0);

      ngMocks.trigger('input', 'input');
      expect(edits).toBe(1);
      ngMocks.touch('input');
      expect(control.value).toBe('next');
      expect(control.touched).toBe(true);
    } finally {
      cleanup.unsubscribe();
    }
  });
});
