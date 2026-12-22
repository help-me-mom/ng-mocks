import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: FocusStateComponent,
      multi: true,
    },
  ],
  selector: 'focus-state-editor',
  ['standalone' as never]: false,
  host: {
    '(focusin)': 'active = true',
    '(focusout)': 'active = false',
    '[class.active]': 'active',
  },
  template:
    '<input #editor [value]="value" (input)="onChange(editor.value)" (blur)="onTouched()" />',
})
class FocusStateComponent implements ControlValueAccessor {
  public active = false;
  public value = '';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.value = value;
  }
}

/**
 * Host listeners can update styling while the inner editor reports touch.
 * Touch must release the input and commit its pending change before another field receives focus.
 */
describe('ng-mocks-touch:focus styling', () => {
  it('commits the pending change when the editor handles blur locally', () => {
    TestBed.configureTestingModule({
      declarations: [FocusStateComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(
      '<focus-state-editor [formControl]="control"></focus-state-editor><input id="next" />',
      { control },
    );
    const editor = ngMocks.find(FocusStateComponent);
    expect(ngMocks.get(editor, NgControl).valueAccessor).toBe(
      editor.componentInstance,
    );
    const input = ngMocks.find(editor, 'input').nativeElement;
    const values: Array<string | null> = [];
    control.valueChanges.subscribe(value => values.push(value));

    ngMocks.change(FocusStateComponent, 'updated');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
    ngMocks.touch(FocusStateComponent);

    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(document.activeElement === input).toBe(false);
    control.markAsUntouched();
    ngMocks.find('#next').nativeElement.focus();
    expect(control.untouched).toBe(true);
    expect(values).toEqual(['updated']);
  });
});
