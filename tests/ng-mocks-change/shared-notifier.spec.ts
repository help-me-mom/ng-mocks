import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { fromEvent, Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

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
class EditorDirective implements ControlValueAccessor, AfterViewInit {
  public edits = 0;
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private readonly input: HTMLInputElement;
  @Input() public stop!: Observable<void>;

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    fromEvent(this.input, 'input')
      .pipe(takeUntil(this.stop))
      .subscribe(() => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
    fromEvent(this.input, 'blur')
      .pipe(takeUntil(this.stop))
      .subscribe(() => {
        this.blurs += 1;
        this.onTouched();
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
 * A shared takeUntil stream can obscure which editor owns each input and blur handler.
 * Compare native edits with changes and touches on separate controls.
 * Check that a read-only notifier also stops its listeners when it emits.
 */
describe('ng-mocks-change:shared notifier', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a native edit on only the first control before the session ends', async () => {
    const stop = new Subject<void>();
    const left = new FormControl('initial', { updateOn: 'blur' });
    const right = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input id="left" editorControl [stop]="stop" [formControl]="left" />' +
        '<input id="right" editorControl [stop]="stop" [formControl]="right" />',
      { left, right, stop },
    );
    await fixture.whenStable();
    const first = ngMocks.get(ngMocks.find('#left'), EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('#left').nativeElement;
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(left.value).toBe('next');
    expect(left.touched).toBe(true);
    expect(right.value).toBe('initial');
    expect(right.touched).toBe(false);
    stop.next();
    ngMocks.trigger(input, 'input');
    ngMocks.trigger(input, 'blur');
    expect(first.edits).toBe(1);
    expect(first.blurs).toBe(1);
  });

  it('commits a change through the correct subscriptions when two editors share a notifier', async () => {
    const stop = new Subject<void>();
    const left = new FormControl('initial', { updateOn: 'blur' });
    const right = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input id="left" editorControl [stop]="stop" [formControl]="left" />' +
        '<input id="right" editorControl [stop]="stop" [formControl]="right" />',
      { left, right, stop },
    );
    await fixture.whenStable();
    const first = ngMocks.get(ngMocks.find('#left'), EditorDirective);
    const second = ngMocks.get(
      ngMocks.find('#right'),
      EditorDirective,
    );
    ngMocks.change('#left', ' next ');
    expect(left.value).toBe('next');
    expect(left.touched).toBe(true);
    expect(first.edits).toBe(1);
    expect(first.blurs).toBe(1);
    expect(right.value).toBe('initial');
    expect(right.touched).toBe(false);
    expect(second.edits).toBe(0);
    expect(second.blurs).toBe(0);
    ngMocks.touch('#right');
    expect(second.blurs).toBe(1);
    expect(right.touched).toBe(true);
    stop.next();
  });

  it('recognizes a read-only notifier and releases its listeners when it emits', async () => {
    const closed = new Subject<void>();
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [stop]="stop" [formControl]="control" />',
      {
        control,
        stop: closed.asObservable(),
      },
    );
    await fixture.whenStable();
    const editor = ngMocks.findInstance(EditorDirective);
    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    closed.next();
    ngMocks.trigger('input', 'input');
    ngMocks.trigger('input', 'blur');
    expect(editor.edits).toBe(1);
    expect(editor.blurs).toBe(1);
  });
});
