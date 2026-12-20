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
import { fromEvent, Subscription } from 'rxjs';
import { map } from 'rxjs/operators';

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
    this.ready.emit(this.input);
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
 * An EventEmitter handler can install an input listener during the accessor's setup.
 * Check piped outputs, parent subscriptions and native handlers.
 * Only a real input event should run the preview. Touch must still commit on blur.
 */
describe('ng-mocks-change:grouped output', () => {
  it('keeps a piped EventEmitter subscription separate from the control', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input id="editor" callbackControl [formControl]="control" />',
      { control },
    );
    const editor = ngMocks.findInstance(CallbackDirective);
    const values: string[] = [];
    const subscription = editor.ready
      .pipe(map(input => input.id))
      .subscribe(id => {
        const input =
          ngMocks.find<HTMLInputElement>('input').nativeElement;
        input.addEventListener('input', () => values.push(id));
      });
    await fixture.whenStable();
    subscription.unsubscribe();
    expect(subscription.closed).toBe(true);

    ngMocks.change('input', ' next ');
    expect(control.value).toBe(' next ');
    expect(control.touched).toBe(false);
    expect(values).toEqual([]);
    ngMocks.trigger('input', 'input');
    expect(values).toEqual(['editor']);
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });

  it('keeps a subscription created by an output listener separate from the control cleanup', async () => {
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

  it('keeps a DOM listener created by an output listener separate from the control cleanup', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    let edits = 0;
    const fixture = MockRender(
      '<input callbackControl (ready)="observe($event)" [formControl]="control" />',
      {
        control,
        observe: (input: HTMLInputElement) =>
          input.addEventListener('input', () => {
            edits += 1;
          }),
      },
    );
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
  });
});
