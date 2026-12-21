import {
  afterNextRender,
  Directive,
  ElementRef,
  Injector,
  Input,
  OnDestroy,
  OnInit,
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
      useExisting: CommitDirective,
      multi: true,
    },
  ],
  selector: 'input[commitControl]',
  standalone: false,
})
class CommitDirective implements ControlValueAccessor, OnDestroy {
  @Input() public editEvent = 'blur';
  @Input() public touchEvent = 'change';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private removeEdit?: () => void;
  private removeTouch?: () => void;

  public constructor(
    element: ElementRef,
    private readonly renderer: Renderer2,
    private readonly injector: Injector,
  ) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
    if (this.editEvent && !this.removeEdit) {
      afterNextRender(
        async () => {
          await Promise.resolve();
          this.removeEdit = this.renderer.listen(
            this.input,
            this.editEvent,
            () => this.onChange(this.input.value.trim()),
          );
        },
        { injector: this.injector },
      );
    }
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
    if (this.touchEvent && !this.removeTouch) {
      afterNextRender(
        async () => {
          await Promise.resolve();
          this.removeTouch = this.renderer.listen(
            this.input,
            this.touchEvent,
            () => this.onTouched(),
          );
        },
        { injector: this.injector },
      );
    }
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.removeEdit?.();
    this.removeTouch?.();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: NativeDirective,
      multi: true,
    },
  ],
  selector: 'input[nativeCommit]',
  standalone: false,
})
class NativeDirective implements ControlValueAccessor, OnDestroy {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private readonly commit = () =>
    this.onChange(this.input.value.trim());
  private listening = false;

  public constructor(
    element: ElementRef,
    private readonly injector: Injector,
  ) {
    this.input = element.nativeElement;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
    // Angular registers a no-op callback when it disconnects the control.
    if (this.listening) {
      return;
    }
    this.listening = true;
    afterNextRender(
      async () => {
        await Promise.resolve();
        this.input.addEventListener('blur', this.commit);
      },
      { injector: this.injector },
    );
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    this.input.removeEventListener('blur', this.commit);
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: InitializedDirective,
      multi: true,
    },
  ],
  selector: 'input[initializedControl]',
  standalone: false,
})
class InitializedDirective extends CommitDirective implements OnInit {
  public constructor(
    private readonly host: ElementRef,
    renderer: Renderer2,
    injector: Injector,
  ) {
    super(host, renderer, injector);
  }

  public ngOnInit(): void {
    this.host.nativeElement.autocomplete = 'off';
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DeferredDirective,
      multi: true,
    },
  ],
  selector: 'input[deferredControl]',
  standalone: false,
})
class DeferredDirective extends CommitDirective implements OnDestroy {
  private dispose?: () => void;

  public constructor(
    private readonly host: ElementRef,
    private readonly listener: Renderer2,
    private readonly context: Injector,
  ) {
    super(host, listener, context);
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
    if (!this.dispose) {
      // The render callback schedules the work without returning its promise.
      afterNextRender(
        () => {
          Promise.resolve().then(() => {
            const input: HTMLInputElement = this.host.nativeElement;
            this.dispose = this.listener.listen(input, 'blur', () =>
              this.onChange(input.value.trim()),
            );
          });
        },
        { injector: this.context },
      );
    }
  }

  public ngOnDestroy(): void {
    this.dispose?.();
    super.ngOnDestroy();
  }
}

/**
 * Deferred registration can hide whether a listener handles an edit or a touch.
 * Keep the operations separate for a single registration, even across a render callback.
 * When both registrations overlap, check DOM dispatch and explicit callback selection.
 */
describe('ng-mocks-change:async registration', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        CommitDirective,
        NativeDirective,
        InitializedDirective,
        DeferredDirective,
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('keeps the edit filter when a render callback returns no promise', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input deferredControl touchEvent="" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(DeferredDirective);
    element.nativeElement.value = ' pending ';
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');

    ngMocks.trigger(element, 'blur');
    expect(control.value).toBe('pending');
  });

  it('keeps the edit filter after a synchronous init hook', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input initializedControl touchEvent="" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(InitializedDirective);
    expect(element.nativeElement.autocomplete).toBe('off');
    element.nativeElement.value = ' pending ';
    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('initial');
    ngMocks.trigger(element, 'blur');
    expect(control.value).toBe('pending');
  });

  it('touches the control without committing an edit scheduled on blur', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input commitControl touchEvent="" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(CommitDirective);
    element.nativeElement.value = ' pending ';

    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(element.nativeElement.value).toBe(' pending ');

    // The edit listener still runs on a real blur.
    ngMocks.trigger(element, 'blur');
    expect(control.value).toBe('pending');
  });

  it('changes the control without invoking a touch scheduled on change', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input commitControl editEvent="" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(CommitDirective);

    ngMocks.change(element, ' updated ');

    expect(control.value).toBe(' updated ');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(element.nativeElement.value).toBe(' updated ');

    ngMocks.trigger(element, 'change');
    expect(control.touched).toBe(true);
  });

  it('keeps a native edit listener out of the touch operation', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input nativeCommit [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(NativeDirective);
    element.nativeElement.value = ' pending ';

    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    ngMocks.trigger(element, 'blur');
    expect(control.value).toBe('pending');
  });

  it('dispatches blur when both async registrations can own it', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input commitControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(CommitDirective);
    element.nativeElement.value = ' pending ';

    // Both callbacks resumed after await. Only the accessor knows which one handles blur.
    ngMocks.touch(element);
    expect(control.value).toBe('pending');
    expect(control.untouched).toBe(true);

    element.nativeElement.value = ' another ';
    ngMocks.touch(element, 'onTouched');
    expect(control.touched).toBe(true);
    expect(control.value).toBe('pending');
  });

  it('allows a direct change when async ownership is ambiguous', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input commitControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const element = ngMocks.find(CommitDirective);

    ngMocks.change(element, ' updated ');
    expect(control.touched).toBe(true);
    expect(control.value).toBe('updated');

    control.markAsUntouched();
    ngMocks.change(element, ' direct ', 'onChange');
    expect(control.untouched).toBe(true);
    expect(control.value).toBe(' direct ');
  });

  it('keeps scheduled input and blur listeners for their matching callbacks', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input commitControl editEvent="input" touchEvent="blur" [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();

    ngMocks.change('input', ' updated ');

    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });
});
