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
      useExisting: EditorComponent,
      multi: true,
    },
  ],
  selector: 'custom-editor',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class EditorComponent implements ControlValueAccessor {
  public readonly writes: string[] = [];
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.writes.push(value);
  }
}

describe('ng-mocks-change:custom template listeners', () => {
  // Neither listener belongs to the accessor.
  const template = `<custom-editor [formControl]="control"
    (input)="events.push('input')" (blur)="events.push('blur')">
  </custom-editor>`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses the registered change callback when the parent observes input', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(EditorComponent);
    const editor = ngMocks.get(element, EditorComponent);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      editor,
    );

    ngMocks.change(EditorComponent, 'updated');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(editor.writes).toEqual(['initial', 'updated']);
    expect(events).toEqual([]);
  });

  it('uses the registered touch callback when the parent observes blur', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });

    ngMocks.touch(EditorComponent);

    expect(control.value).toBe('initial');
    expect(control.pristine).toBe(true);
    expect(control.touched).toBe(true);
    expect(events).toEqual([]);
  });
});
