import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: InnerControlComponent,
      multi: true,
    },
  ],
  selector: 'inner-control-editor',
  ['standalone' as never]: false,
  host: {
    '(focusin)': 'active = true',
    '(focusout)': 'active = false',
    '[class.active]': 'active',
  },
  template: `
    <input
      #editor
      [formControl]="inner"
      (input)="onChange(editor.value)"
      (blur)="onTouched()"
    />
  `,
})
class InnerControlComponent implements ControlValueAccessor {
  public readonly inner = new FormControl('');
  public active = false;
  public touches = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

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

/**
 * A host can use focusout for styling while its editor reports blur.
 * A reactive input or a hidden sibling used to leave the outer edit pending.
 * Report one touch and leave independent controls alone.
 */
describe('ng-mocks-touch:inner control', () => {
  const template =
    '<inner-control-editor [formControl]="control"></inner-control-editor>';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [InnerControlComponent],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a pending edit from a reactive editor once', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);
    const accessor = editor.componentInstance;
    expect(ngMocks.get(editor, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(accessor.inner.value).toBe('initial');
    const values: Array<string | null> = [];
    control.valueChanges.subscribe(value => values.push(value));

    ngMocks.change(editor, 'updated');
    expect(accessor.inner.value).toBe('updated');
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);

    ngMocks.touch(editor);
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(accessor.touches).toBe(1);
    expect(values).toEqual(['updated']);
  });

  it('commits the next edit with a named touch on an already touched control', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);
    control.markAsTouched();

    ngMocks.change(editor, 'next');
    expect(control.value).toBe('initial');
    ngMocks.touch(editor, 'onTouched');

    expect(control.value).toBe('next');
    expect(editor.componentInstance.touches).toBe(1);
  });

  it('touches the accessor without creating an edit', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);

    ngMocks.touch(editor);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(editor.componentInstance.touches).toBe(1);
  });

  it('reports every interaction after the form was already marked as touched', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);

    control.markAsTouched();
    ngMocks.touch(editor);
    expect(editor.componentInstance.touches).toBe(1);
    ngMocks.touch(editor, 'onTouched');
    expect(editor.componentInstance.touches).toBe(2);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });

  it('commits an edit when a hidden field accompanies the editor', () => {
    TestBed.overrideComponent(InnerControlComponent, {
      set: {
        template: `
          <input type="hidden" name="value" [value]="inner.value" />
          <input #editor [value]="inner.value"
            (input)="onChange(editor.value)" (blur)="onTouched()" />
        `,
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);
    const input = ngMocks.find(editor, 'input:not([type=hidden])');
    let blurs = 0;
    input.nativeElement.addEventListener('blur', () => {
      blurs += 1;
    });

    ngMocks.change(editor, 'updated');
    expect(control.value).toBe('initial');
    ngMocks.touch(editor);

    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(editor.componentInstance.touches).toBe(1);
    expect(blurs).toBe(1);
  });

  it('commits a range edit without choosing a field for the user', () => {
    TestBed.overrideComponent(InnerControlComponent, {
      set: {
        template: `
          <input #start [value]="inner.value" (input)="onChange(start.value)" (blur)="onTouched()" />
          <input #end (input)="onChange(end.value)" (blur)="onTouched()" />
        `,
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);
    const values: Array<string | null> = [];
    control.valueChanges.subscribe(value => values.push(value));

    ngMocks.change(editor, 'updated');
    expect(control.value).toBe('initial');
    ngMocks.touch(editor);
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
    expect(editor.componentInstance.touches).toBe(1);
    expect(values).toEqual(['updated']);
  });

  it('keeps a separate reactive input untouched when the host handles focusout', () => {
    TestBed.overrideComponent(InnerControlComponent, {
      set: {
        host: { '(focusout)': 'onTouched()' },
        template: '<input [formControl]="inner" />',
      },
    });
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(template, { control });
    const editor = ngMocks.find(InnerControlComponent);

    ngMocks.change(editor, 'updated');
    ngMocks.touch(editor);

    expect(control.touched).toBe(true);
    expect(control.value).toBe('updated');
    expect(editor.componentInstance.touches).toBe(1);
    expect(editor.componentInstance.inner.untouched).toBe(true);

    ngMocks.touch(editor, 'onTouched');
    expect(editor.componentInstance.touches).toBe(2);
    expect(editor.componentInstance.inner.untouched).toBe(true);
  });

  it('respects a reset by the parent after the host reports a touch', () => {
    TestBed.overrideComponent(InnerControlComponent, {
      set: {
        host: { '(focusout)': 'onTouched()' },
        template: '<input [formControl]="inner" />',
      },
    });
    const control = new FormControl('draft');
    MockRender(
      `<div (focusout)="control.reset('')">${template}</div>`,
      { control },
    );
    const editor = ngMocks.find(InnerControlComponent);

    ngMocks.touch(editor);

    expect(editor.componentInstance.touches).toBe(1);
    expect(control.value).toBe('');
    expect(control.untouched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('lets Angular apply a single host touch on submit', () => {
    TestBed.overrideComponent(InnerControlComponent, {
      set: {
        host: { '(focusout)': 'onTouched()' },
        template: '<input [formControl]="inner" />',
      },
    });
    const control = new FormControl('initial', {
      updateOn: 'submit',
    });
    MockRender(
      `<form [formGroup]="form">
        <inner-control-editor formControlName="name"></inner-control-editor>
      </form>`,
      { form: new FormGroup({ name: control }) },
    );
    const editor = ngMocks.find(InnerControlComponent);

    ngMocks.change(editor, 'updated');
    ngMocks.touch(editor);
    expect(control.untouched).toBe(true);
    expect(control.value).toBe('initial');
    expect(editor.componentInstance.touches).toBe(1);

    ngMocks.touch(editor);
    expect(editor.componentInstance.touches).toBe(2);
    expect(control.untouched).toBe(true);

    ngMocks.trigger('form', 'submit');
    expect(control.touched).toBe(true);
    expect(control.value).toBe('updated');
  });
});
