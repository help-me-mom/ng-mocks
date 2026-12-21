import { Directive, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { Subject } from 'rxjs';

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
class EditorDirective implements ControlValueAccessor {
  @Output() public readonly preview = new Subject<string>();
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.preview.next(value);
  }
}

/**
 * Wrapping an output observer can change the receiver RxJS supplies to its callbacks.
 * Compare unsubscribe behavior with a plain Subject across RxJS versions.
 * Subscriptions without a next handler must stay open until completion.
 */
describe('ng-mocks-change:observer context', () => {
  it('preserves the unsubscribe context supplied by RxJS', () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    const editor = ngMocks.findInstance(EditorDirective);
    const plain = new Subject<string>();
    const values: string[] = [];
    // RxJS 6 supplies an unsubscribe method on the callback context.
    const observer = {
      next(this: { unsubscribe?: () => void }, value: string) {
        values.push(value);
        if (this.unsubscribe) {
          this.unsubscribe();
        }
      },
    };
    const native = plain.subscribe(observer);
    const output = editor.preview.subscribe(observer);
    plain.next('first');
    plain.next('second');
    const expected = values.slice();
    values.length = 0;
    control.setValue('first');
    control.setValue('second');

    expect(expected[0]).toBe('first');
    expect(values).toEqual(expected);
    expect(output.closed).toBe(native.closed);
    native.unsubscribe();
    output.unsubscribe();
  });

  it('keeps subscriptions without a next handler open until completion', () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input editorControl [formControl]="control" />', {
      control,
    });
    const editor = ngMocks.findInstance(EditorDirective);
    let completed = 0;
    const subscription = editor.preview.subscribe();
    const observer = editor.preview.subscribe({
      next: undefined,
      complete: () => {
        completed += 1;
      },
    });
    control.setValue('updated');
    expect(subscription.closed).toBe(false);
    expect(observer.closed).toBe(false);
    expect(completed).toBe(0);
    editor.preview.complete();
    expect(subscription.closed).toBe(true);
    expect(observer.closed).toBe(true);
    expect(completed).toBe(1);
  });
});
