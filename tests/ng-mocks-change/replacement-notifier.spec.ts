import {
  Directive,
  ElementRef,
  Input,
  OnChanges,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { fromEvent, Observable, Subject } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';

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
class EditorDirective implements ControlValueAccessor, OnChanges {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  @Input() public stop?: Observable<void>;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public ngOnChanges(): void {
    const stop = this.stop;
    if (!stop) {
      return;
    }
    // Each editing session has its own lifetime. Keep the existing form control.
    Promise.resolve().then(() => {
      fromEvent(this.input, 'input')
        .pipe(
          takeUntil(stop),
          map(() => this.input.value.trim()),
        )
        .subscribe(value => {
          this.edits += 1;
          this.onChange(value);
        });
      fromEvent(this.input, 'blur')
        .pipe(takeUntil(stop))
        .subscribe(() => {
          this.blurs += 1;
          this.onTouched();
        });
    });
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
 * An editing session can supply or replace its cleanup stream without replacing the control.
 * Check a late first session and a second session after the first ends.
 * Each edit must commit once. Ending the session must release both listeners.
 */
describe('ng-mocks-change:replacement notifier', () => {
  it('starts the first session after the control was rendered', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const session = new Subject<void>();
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [stop]="stop" [formControl]="control" />',
      {
        control,
        stop: undefined as Observable<void> | undefined,
      },
    );
    fixture.componentInstance.stop = session.asObservable();
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' first ');
    expect(control.value).toBe('first');
    expect(control.touched).toBe(true);
    expect(editor.edits).toBe(1);
    expect(editor.blurs).toBe(1);
    session.next();
  });

  it('commits edits through a new session after the previous session ends', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const first = new Subject<void>();
    const second = new Subject<void>();
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [stop]="stop" [formControl]="control" />',
      {
        control,
        stop: first.asObservable(),
      },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' first ');
    expect(control.value).toBe('first');
    expect(editor.edits).toBe(1);
    expect(editor.blurs).toBe(1);
    first.next();
    fixture.componentInstance.stop = second.asObservable();
    fixture.detectChanges();
    await fixture.whenStable();
    ngMocks.change('input', ' second ');
    expect(control.value).toBe('second');
    expect(editor.edits).toBe(2);
    expect(editor.blurs).toBe(2);
    second.next();
    ngMocks.trigger('input', 'input');
    ngMocks.trigger('input', 'blur');
    expect(editor.edits).toBe(2);
    expect(editor.blurs).toBe(2);
  });
});
