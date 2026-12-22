import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';

import { ngMocks } from 'ng-mocks';

@Component({
  selector: 'signal-field-editor',
  standalone: true,
  imports: [ReactiveFormsModule],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: Editor, multi: true },
  ],
  host: {
    '(focusin)': 'active = true',
    '(focusout)': 'onFocusOut()',
    '[class.active]': 'active',
  },
  template: `<input
    #editor
    [formControl]="inner"
    (input)="onChange(editor.value)"
    (blur)="onTouched()"
  />`,
})
class Editor implements ControlValueAccessor {
  public readonly inner = new FormControl('');
  public active = false;
  public reportOnExit = false;
  public touches = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public onFocusOut(): void {
    this.active = false;
    if (this.reportOnExit) {
      this.onTouched();
    }
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = () => {
      this.touches += 1;
      callback();
    };
  }

  public writeValue(value: string): void {
    this.inner.setValue(value, { emitEvent: false });
  }
}

@Component({
  selector: 'signal-editor-host',
  standalone: true,
  imports: [Editor, FormField],
  template:
    '<signal-field-editor [formField]="fields.name"></signal-field-editor>',
})
class Host {
  public readonly fields = form(signal({ name: 'initial' }));
}

/**
 * A signal field can use a value accessor with an inner reactive control.
 * Focusout may only update the host style or may already report the touch.
 */
describe('ng-mocks-touch:signal editor', () => {
  it('reports the touch when focusout only updates the host style', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const editor = ngMocks.find(fixture, Editor);
    const field = fixture.componentInstance.fields.name();
    const mark = field.markAsTouched;
    expect(fixture.componentInstance.fields.name().touched()).toBe(
      false,
    );

    ngMocks.touch(editor);
    expect(fixture.componentInstance.fields.name().touched()).toBe(
      true,
    );
    expect(editor.componentInstance.touches).toBe(1);
    expect(editor.componentInstance.inner.touched).toBe(false);

    // The field stays touched, but the next blur still needs its callback.
    ngMocks.touch(editor, 'onTouched');
    expect(editor.componentInstance.touches).toBe(2);
    expect(editor.componentInstance.inner.touched).toBe(false);
    expect(field.dirty()).toBe(false);
    expect(field.value()).toBe('initial');
    expect(field.markAsTouched).toBe(mark);
  });

  it('does not repeat the callback handled by focusout', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const editor = ngMocks.find(fixture, Editor);
    editor.componentInstance.reportOnExit = true;

    ngMocks.touch(editor, 'onTouched');
    expect(fixture.componentInstance.fields.name().touched()).toBe(
      true,
    );
    expect(editor.componentInstance.touches).toBe(1);
    ngMocks.touch(editor, 'onTouched');
    expect(editor.componentInstance.touches).toBe(2);
  });

  it('keeps a field callback stub after focusout', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const editor = ngMocks.find(fixture, Editor);
    editor.componentInstance.reportOnExit = true;
    const field = fixture.componentInstance.fields.name();
    let touches = 0;
    const mark = ngMocks.stubMember(field, 'markAsTouched', () => {
      touches += 1;
    });

    ngMocks.touch(editor);

    expect(touches).toBe(1);
    expect(editor.componentInstance.touches).toBe(1);
    expect(field.markAsTouched).toBe(mark);
  });
});
