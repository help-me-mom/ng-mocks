import { Component, ElementRef, ViewChild } from '@angular/core';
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
      useExisting: EditorComponent,
      multi: true,
    },
  ],
  selector: 'inner-blur-editor',
  ['standalone' as never]: false,
  host: {
    '(focus)': 'editor.nativeElement.focus()',
  },
  template:
    '<input #editor [value]="value" (input)="onChange(editor.value)" (blur)="onTouched()" />',
})
class EditorComponent implements ControlValueAccessor {
  @ViewChild('editor', {} as never) public editor?: ElementRef;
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
 * A control can forward focus to an inner input and rely on that input's own blur listener.
 * Touch must release the input and commit its pending change before another field receives focus.
 */
describe('ng-mocks-touch:inner blur', () => {
  it('commits the pending change when the editor handles blur locally', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(
      '<inner-blur-editor [formControl]="control"></inner-blur-editor><input id="next" />',
      { control },
    );
    const editor = ngMocks.find(EditorComponent);
    expect(ngMocks.get(editor, NgControl).valueAccessor).toBe(
      editor.componentInstance,
    );
    const input = ngMocks.find(editor, 'input').nativeElement;
    const values: Array<string | null> = [];
    control.valueChanges.subscribe(value => values.push(value));

    ngMocks.change(EditorComponent, 'updated');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
    ngMocks.touch(EditorComponent);

    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(document.activeElement === input).toBe(false);
    control.markAsUntouched();
    ngMocks.find('#next').nativeElement.focus();
    expect(control.untouched).toBe(true);
    expect(values).toEqual(['updated']);
  });

  it('releases focus to the document with one editor blur', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender(
      '<inner-blur-editor [formControl]="control"></inner-blur-editor><input id="next" />',
      { control },
    );
    const events: string[] = [];
    ngMocks
      .find('inner-blur-editor input')
      .nativeElement.addEventListener('blur', () =>
        events.push('blur'),
      );
    ngMocks
      .find('#next')
      .nativeElement.addEventListener('focus', () =>
        events.push('focus'),
      );

    ngMocks.touch(EditorComponent);

    expect(control.touched).toBe(true);
    expect(document.activeElement === document.body).toBe(true);
    expect(events).toEqual(['blur']);
  });
});
