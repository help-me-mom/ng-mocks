import {
  AfterViewInit,
  Directive,
  ElementRef,
  input,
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

let closed: Subject<void>;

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
  public readonly stop = input<Observable<void>>(
    closed.asObservable(),
  );

  public constructor(element: ElementRef) {
    this.input = element.nativeElement;
  }

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    fromEvent(this.input, 'input')
      .pipe(takeUntil(this.stop()))
      .subscribe(() => {
        this.edits += 1;
        this.onChange(this.input.value.trim());
      });
    fromEvent(this.input, 'blur')
      .pipe(takeUntil(this.stop()))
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
 * A signal input can supply the read-only stream that stops the editor's subscriptions.
 * Check an unbound default and a parent override.
 * Emitting on the active stream must stop input and blur after the edit commits.
 */
describe('ng-mocks-change:signal notifier', () => {
  beforeEach(() => {
    closed = new Subject<void>();
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the initial read-only stream without an explicit binding', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    const fixture = MockRender(
      '<input editorControl [formControl]="control" />',
      { control },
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

  // The root TypeScript runner does not compile signal inputs.
  const definition = (
    EditorDirective as typeof EditorDirective & {
      ɵdir?: { inputs?: { stop?: unknown } };
    }
  ).ɵdir;
  if (definition?.inputs?.stop) {
    it('uses the stream supplied by the parent instead of the default', async () => {
      const session = new Subject<void>();
      const control = new FormControl('initial', {
        updateOn: 'blur',
      });
      const fixture = MockRender(
        '<input editorControl [stop]="stop" [formControl]="control" />',
        {
          control,
          stop: session.asObservable(),
        },
      );
      await fixture.whenStable();
      const editor = ngMocks.findInstance(EditorDirective);
      closed.next();
      ngMocks.change('input', ' next ');
      expect(control.value).toBe('next');
      expect(control.touched).toBe(true);
      session.next();
      ngMocks.trigger('input', 'input');
      ngMocks.trigger('input', 'blur');
      expect(editor.edits).toBe(1);
      expect(editor.blurs).toBe(1);
    });
  }
});
