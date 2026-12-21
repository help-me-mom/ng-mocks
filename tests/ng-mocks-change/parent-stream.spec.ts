import {
  AfterViewInit,
  Directive,
  ElementRef,
  EventEmitter,
  Input,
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
  combineLatest,
  fromEvent,
  Observable,
  Subscription,
} from 'rxjs';
import { map, withLatestFrom } from 'rxjs/operators';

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
  ['standalone' as never]: false,
})
class CallbackDirective
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  @Input() public currency!: Observable<string>;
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

/**
 * A parent preview and an accessor can share a currency stream without sharing cleanup.
 * Check both subscription orders and previews added after rendering.
 * Direct edits must skip the preview while native input still reaches it.
 */
describe('ng-mocks-change:parent subscription', () => {
  it('keeps a preview installed after rendering separate from a shared cleanup stream', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const currency = new BehaviorSubject('EUR').asObservable();
    const fixture = MockRender(
      '<input callbackControl [currency]="currency" [formControl]="control" />',
      {
        control,
        currency,
      },
    );
    await fixture.whenStable();

    // Neither order of subscription makes currency a teardown signal for the preview.
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const edits = fromEvent(input, 'input');
    const previews: string[] = [];
    const first = edits
      .pipe(withLatestFrom(currency))
      .subscribe(([, code]) => previews.push(code));
    const second = combineLatest(edits, currency).subscribe(
      ([, code]) => previews.push(code),
    );
    try {
      ngMocks.change('input', ' next ');
      expect(control.value).toBe(' next ');
      expect(control.touched).toBe(false);
      expect(previews).toEqual([]);
      ngMocks.trigger('input', 'input');
      expect(previews).toEqual(['EUR', 'EUR']);
    } finally {
      first.unsubscribe();
      second.unsubscribe();
    }
  });

  it('leaves a parent input listener idle when both components use the same stream', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const currency = new BehaviorSubject('EUR').asObservable();
    const cleanup = new Subscription();
    let edits = 0;
    const fixture = MockRender(
      '<input callbackControl (ready)="observe($event)" [currency]="currency" [formControl]="control" />',
      {
        control,
        currency,
        observe: (input: HTMLInputElement) =>
          cleanup.add(
            fromEvent(input, 'input')
              .pipe(withLatestFrom(currency))
              .subscribe(() => {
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
    } finally {
      cleanup.unsubscribe();
    }
  });

  it('leaves a parent preview idle when the input subscribes before the shared stream', async () => {
    TestBed.configureTestingModule({
      declarations: [CallbackDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const currency = new BehaviorSubject('EUR').asObservable();
    const cleanup = new Subscription();
    let edits = 0;
    const fixture = MockRender(
      '<input callbackControl (ready)="observe($event)" [currency]="currency" [formControl]="control" />',
      {
        control,
        currency,
        observe: (input: HTMLInputElement) =>
          cleanup.add(
            combineLatest([
              fromEvent(input, 'input'),
              currency,
            ]).subscribe(() => {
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
    } finally {
      cleanup.unsubscribe();
    }
  });
});
