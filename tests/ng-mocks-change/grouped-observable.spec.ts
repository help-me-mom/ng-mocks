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
import {
  fromEvent,
  Observable,
  Subject,
  Subscribable,
  Subscription,
} from 'rxjs';
import { last, map, take } from 'rxjs/operators';

import { MockRender, ngMocks } from 'ng-mocks';

// Keep the RxJS interface out of the emitted @Output metadata.
type EditorConnection = Subscribable<HTMLInputElement>;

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
  private readonly active = new Subject<HTMLInputElement>();
  @Output('ready') public readonly updates =
    this.active.asObservable();
  @Output() public readonly initialized = this.active.pipe(take(1));
  @Output() public optional?: Subject<void>;
  // Subscribable exposes only unsubscribe on its handle.
  @Output()
  public readonly connected: EditorConnection = {
    subscribe: observer => {
      const subscription = this.active.subscribe(observer);
      return { unsubscribe: () => subscription.unsubscribe() };
    },
  };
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
    this.active.next(this.input);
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
 * An output observer can install an input preview while the accessor registers its own cleanup.
 * Keep previews separate across aliases, operators, forwarded Subjects and completion handlers.
 * Preserve observer methods, unsubscribe handles and the original output after reset.
 */
describe('ng-mocks-change:grouped observable output', () => {
  it('preserves unsubscribe-only handles on a read-only output', async () => {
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
    const values: string[] = [];
    const active = editor.connected.subscribe({
      next: input => values.push(input.value),
    });
    const cancelled = editor.connected.subscribe({
      next: () => values.push('cancelled'),
    });
    cancelled.unsubscribe();
    await fixture.whenStable();
    expect(values).toEqual(['initial']);
    expect('next' in active).toBe(false);
    active.unsubscribe();
  });

  it('keeps a programmatic observer and its preview separate from the control', async () => {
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

  it('keeps an observer separate when its subscription exposes only unsubscribe', async () => {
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
    cleanup.add(editor.connected.subscribe(observer));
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

  it('keeps a Subject forwarding an output separate from the control', async () => {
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
    const relay = new Subject<HTMLInputElement>();
    cleanup.add(relay.subscribe(observer));
    cleanup.add(editor.connected.subscribe(relay));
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

  it('preserves the teardown of an output adapted to an Observable', async () => {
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
    const connected = new Observable<HTMLInputElement>(subscriber =>
      editor.connected.subscribe(subscriber),
    );
    cleanup.add(connected.subscribe(observer));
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

  it('keeps call records available on the subscriber method', async () => {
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
    const calls: string[] = [];
    const preview = Object.assign(new Subscription(), {
      next: Object.assign(
        (input: HTMLInputElement) => calls.push(input.value),
        { calls },
      ),
    });
    preview.add(editor.updates.subscribe(preview));
    await fixture.whenStable();
    expect(preview.next.calls).toBe(calls);
    expect(preview.next.calls).toEqual(['initial']);
    preview.unsubscribe();
  });

  it('preserves teardown when a partial observer owns its subscriptions', async () => {
    class Preview extends Subscription {
      public edits = 0;

      public next(input: HTMLInputElement): void {
        this.add(
          fromEvent(input, 'input').subscribe(() => {
            this.edits += 1;
          }),
        );
      }
    }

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
    const preview = new Preview();
    preview.add(editor.updates.subscribe(preview));
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe(' next ');
    expect(control.touched).toBe(false);
    expect(preview.edits).toBe(0);
    ngMocks.trigger('input', 'input');
    expect(preview.edits).toBe(1);
    preview.unsubscribe();
    ngMocks.trigger('input', 'input');
    expect(preview.edits).toBe(1);
    TestBed.resetTestingModule();
    expect(preview.next).toBe(Preview.prototype.next);
  });

  it('keeps a positional completion handler separate from the control', async () => {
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
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const values: string[] = [];
    const subscription = editor.initialized.subscribe(
      undefined,
      undefined,
      () => {
        input.addEventListener('input', () =>
          values.push(input.value),
        );
      },
    );
    await fixture.whenStable();
    expect(subscription.closed).toBe(true);

    ngMocks.change('input', ' next ');
    expect(control.value).toBe(' next ');
    expect(control.touched).toBe(false);
    expect(values).toEqual([]);
    ngMocks.trigger('input', 'input');
    expect(values).toEqual([' next ']);
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });

  it('keeps a preview emitted on completion separate from the control', async () => {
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
    const values: string[] = [];
    const subscription = editor.initialized
      .pipe(last())
      .subscribe(input => {
        input.addEventListener('input', () =>
          values.push(input.value),
        );
      });
    await fixture.whenStable();
    expect(subscription.closed).toBe(true);

    ngMocks.change('input', ' next ');
    expect(control.value).toBe(' next ');
    expect(control.touched).toBe(false);
    expect(values).toEqual([]);
    ngMocks.trigger('input', 'input');
    expect(values).toEqual([' next ']);
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });

  it('keeps a preview installed through an operator separate from the control', async () => {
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
    const values: string[] = [];
    const subscription = editor.updates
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
    expect(values).toEqual(['']);
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
  });

  it('keeps observer subscriptions and restores the original output after reset', async () => {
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
    const values: string[] = [];
    const subscription = editor.updates.subscribe({
      next: input => values.push(input.value),
    });
    await fixture.whenStable();
    expect(values).toEqual(['initial']);
    expect(editor.optional).toBeUndefined();
    subscription.unsubscribe();
    expect(subscription.closed).toBe(true);

    TestBed.resetTestingModule();
    expect(
      Object.getOwnPropertyDescriptor(editor.updates, 'subscribe'),
    ).toBeUndefined();
  });

  it('keeps the parent subscription separate through a read-only aliased output', async () => {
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
    const editor = ngMocks.findInstance(CallbackDirective);
    expect(ngMocks.output('input', 'ready') === editor.updates).toBe(
      true,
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
