import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  OnDestroy,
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
  BehaviorSubject,
  fromEvent,
  Observable,
  Subscription,
} from 'rxjs';
import { map } from 'rxjs/operators';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorDirective,
      multi: true,
    },
  ],
  selector: 'input[editorControl]',
  ['standalone' as never]: false,
})
class EditorDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private readonly cleanup = new Subscription();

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
    this.cleanup.add(
      fromEvent(this.input, 'input').subscribe(() => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      }),
    );
    this.cleanup.add(
      fromEvent(this.input, 'blur').subscribe(() => {
        this.blurs += 1;
        this.onTouched();
      }),
    );
  }

  public ngOnDestroy(): void {
    this.cleanup.unsubscribe();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CallbackDirective,
      multi: true,
    },
  ],
  selector: 'input[callbackControl]',
  ['standalone' as never]: false,
})
class CallbackDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  @Output() public readonly ready =
    new EventEmitter<HTMLInputElement>();
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private readonly cleanup = new Subscription();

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
    this.cleanup.add(
      active.subscribe(input => this.ready.emit(input)),
    );
    this.cleanup.add(
      fromEvent(this.input, 'blur')
        .pipe(map(() => this.input.value.trim()))
        .subscribe(value => {
          this.onChange(value);
          this.onTouched();
        }),
    );
  }

  public ngOnDestroy(): void {
    this.cleanup.unsubscribe();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DirectDirective,
      multi: true,
    },
  ],
  selector: 'input[directControl]',
  ['standalone' as never]: false,
})
class DirectDirective implements ControlValueAccessor, OnDestroy {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  private edit?: Subscription;
  private commit?: Subscription;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async registerOnChange(
    callback: (value: string) => void,
  ): Promise<void> {
    this.onChange = callback;
    if (this.edit) {
      return;
    }
    await Promise.resolve();
    this.edit = fromEvent(this.input, 'input').subscribe(() =>
      this.onChange(this.input.value.trim()),
    );
    this.commit = fromEvent(this.input, 'blur').subscribe(() =>
      this.onChange(this.input.value.trim()),
    );
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.input.value = value;
  }

  public ngOnDestroy(): void {
    if (this.edit) {
      this.edit.unsubscribe();
    }
    if (this.commit) {
      this.commit.unsubscribe();
    }
  }
}

/**
 * fromEvent hides native listeners behind subscriptions and operators.
 * Check direct and grouped subscriptions, blur handling and callback fallback after unsubscribe.
 * Keep parent subscriptions separate and restore subscribe when TestBed resets.
 */
describe('ng-mocks-change:async fromEvent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        EditorDirective,
        CallbackDirective,
        DirectDirective,
      ],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a native edit on blur through the subscriptions', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('commits the same edit through ngMocks.change', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(1);
    expect(accessor.blurs).toBe(1);
  });

  it('uses the callback after unsubscribe without dispatching to an unrelated subscriber', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let edits = 0;
    const subscription = fromEvent(input, 'input').subscribe(() => {
      edits += 1;
    });
    try {
      accessor.ngOnDestroy();
      ngMocks.change('input', ' next ');
      expect(control.value).toBe(' next ');
      expect(accessor.edits).toBe(0);
      expect(edits).toBe(0);
    } finally {
      subscription.unsubscribe();
    }
  });

  it('keeps a subscription created by the parent separate from the accessor', async () => {
    const control = new FormControl('initial');
    let edits = 0;
    const cleanup = new Subscription();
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
      expect(edits).toBe(0);
    } finally {
      cleanup.unsubscribe();
    }
  });

  it('follows a blur handler through an operator and restores subscribe on reset', async () => {
    const subscribe = Observable.prototype.subscribe;
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input callbackControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.find<HTMLInputElement>('input').nativeElement.value =
      ' next ';
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    TestBed.resetTestingModule();
    expect(Observable.prototype.subscribe).toBe(subscribe);
  });

  it('uses a subscription stored directly by the accessor', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input directControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(false);
  });

  it('does not use a blur subscription from registerOnChange for touch', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input directControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    ngMocks.find<HTMLInputElement>('input').nativeElement.value =
      'uncommitted';
    ngMocks.touch('input');
    expect(control.value).toBe('initial');
    expect(control.touched).toBe(true);
  });

  it('touches the accessor through the subscribed blur handler', async () => {
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
    );
    await fixture.whenStable();
    const accessor = ngMocks.findInstance(EditorDirective);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(accessor.edits).toBe(0);
    expect(accessor.blurs).toBe(1);
  });
});
