import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

// Extending a native element needs a runner that preserves ES classes.
class TextEditor extends HTMLElement {
  public get value(): string {
    return this.textContent || '';
  }

  public set value(value: string) {
    this.textContent = value;
  }
}

class TrimEditor extends HTMLElement {
  public get value(): string {
    return this.textContent || '';
  }

  public set value(value: string) {
    this.textContent = value.trim();
  }
}

class OwnEditor extends HTMLElement {
  constructor() {
    super();
    Object.defineProperty(this, 'value', {
      get: () => this.textContent || '',
      set: (value: string) => {
        this.textContent = value.trim();
      },
    });
  }
}

class QuantityEditor extends HTMLElement {
  constructor() {
    super();
    Object.defineProperty(this, 'value', {
      get: () => Number(this.textContent),
      set: (value: number) => {
        this.textContent = String(value);
      },
    });
  }
}

/**
 * Writing a value directly can hide a custom element's setter or overwrite a later model update.
 * Check inherited and own setters, numeric values and writes from valueChanges.
 * Stop the edit if the control is disabled before or during focus.
 */
describe('ng-mocks-change:custom element', () => {
  beforeAll(() => {
    customElements.define('ng-mocks-quantity-editor', QuantityEditor);
    customElements.define('ng-mocks-own-editor', OwnEditor);
    customElements.define('ng-mocks-text-editor', TextEditor);
    customElements.define('ng-mocks-trim-editor', TrimEditor);
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    });
  });

  it('keeps the value of a disabled editor until the control is enabled', () => {
    const control = new FormControl({
      value: 'initial',
      disabled: true,
    });
    MockRender(
      '<ng-mocks-text-editor ngDefaultControl [formControl]="control"></ng-mocks-text-editor>',
      { control },
    );
    const input = ngMocks.find<TextEditor>(
      'ng-mocks-text-editor',
    ).nativeElement;
    ngMocks.change('ng-mocks-text-editor', 'next');
    expect(input.textContent).toBe('initial');
    expect(control.value).toBe('initial');
    expect(control.touched).toBe(false);

    control.enable();
    ngMocks.change('ng-mocks-text-editor', 'enabled');
    expect(input.textContent).toBe('enabled');
    expect(control.value).toBe('enabled');
    expect(control.touched).toBe(true);
  });

  it('stops editing a custom element when its focus listener disables the control', () => {
    const control = new FormControl('initial');
    MockRender(
      '<ng-mocks-text-editor ngDefaultControl [formControl]="control"></ng-mocks-text-editor>',
      { control },
    );
    const input = ngMocks.find<TextEditor>(
      'ng-mocks-text-editor',
    ).nativeElement;
    input.addEventListener('focus', () => control.disable());
    ngMocks.change('ng-mocks-text-editor', 'next');
    expect(control.disabled).toBe(true);
    expect(input.textContent).toBe('initial');
    expect(control.value).toBe('initial');
    expect(control.touched).toBe(false);
  });

  it('keeps the inherited value setter after editing a default control', () => {
    const control = new FormControl('initial');
    MockRender(
      '<ng-mocks-text-editor ngDefaultControl [formControl]="control"></ng-mocks-text-editor>',
      { control },
    );
    const input = ngMocks.find<TextEditor>(
      'ng-mocks-text-editor',
    ).nativeElement;
    expect(input.textContent).toBe('initial');

    ngMocks.change('ng-mocks-text-editor', 'next');
    expect(control.value).toBe('next');
    expect(input.textContent).toBe('next');
    expect(
      Object.getOwnPropertyDescriptor(input, 'value'),
    ).toBeUndefined();

    control.setValue('later');
    expect(input.textContent).toBe('later');
  });

  it('lets the inherited setter normalize the edit before dispatching input', () => {
    const native = new FormControl('initial');
    const control = new FormControl('initial');
    MockRender(
      '<ng-mocks-trim-editor id="native" ngDefaultControl [formControl]="native"></ng-mocks-trim-editor>' +
        '<ng-mocks-trim-editor id="editor" ngDefaultControl [formControl]="control"></ng-mocks-trim-editor>',
      { native, control },
    );
    const reference = ngMocks.find<TrimEditor>('#native');
    reference.nativeElement.value = ' next ';
    ngMocks.trigger(reference, 'input');
    ngMocks.trigger(reference, 'blur');
    expect(native.value).toBe('next');

    const editor = ngMocks.find<TrimEditor>('#editor');
    const values: string[] = [];
    editor.nativeElement.addEventListener('input', () =>
      values.push(editor.nativeElement.textContent || ''),
    );
    ngMocks.change(editor, ' next ');

    expect(values).toEqual(['next']);
    expect(control.value).toBe(native.value);
    expect(editor.nativeElement.value).toBe('next');
    expect(
      Object.getOwnPropertyDescriptor(editor.nativeElement, 'value'),
    ).toBeUndefined();
  });

  it('lets a custom element normalize the edit with its own value setter', () => {
    const control = new FormControl('initial');
    MockRender(
      '<ng-mocks-own-editor ngDefaultControl [formControl]="control"></ng-mocks-own-editor>',
      { control },
    );
    const editor = ngMocks.find<OwnEditor>('ng-mocks-own-editor');
    const descriptor = Object.getOwnPropertyDescriptor(
      editor.nativeElement,
      'value',
    );
    expect(editor.nativeElement.textContent).toBe('initial');

    ngMocks.change(editor, ' next ');

    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(editor.nativeElement.textContent).toBe('next');
    expect(
      Object.getOwnPropertyDescriptor(editor.nativeElement, 'value'),
    ).toEqual(descriptor);
    control.setValue('later');
    expect(editor.nativeElement.textContent).toBe('later');
  });

  it('passes a number to a custom element with a numeric value setter', () => {
    const control = new FormControl(1);
    MockRender(
      '<ng-mocks-quantity-editor ngDefaultControl [formControl]="control"></ng-mocks-quantity-editor>',
      { control },
    );
    const editor = ngMocks.find<QuantityEditor>(
      'ng-mocks-quantity-editor',
    );
    expect(editor.nativeElement.textContent).toBe('1');

    ngMocks.change(editor, 2);

    expect(control.value).toBe(2);
    expect(control.touched).toBe(true);
    expect(editor.nativeElement.textContent).toBe('2');
  });

  it('keeps a normalized write from a valueChanges subscription', () => {
    const control = new FormControl('initial');
    MockRender(
      '<ng-mocks-text-editor ngDefaultControl [formControl]="control"></ng-mocks-text-editor>',
      { control },
    );
    const input = ngMocks.find<TextEditor>(
      'ng-mocks-text-editor',
    ).nativeElement;
    const subscription = control.valueChanges.subscribe(value =>
      control.setValue(value!.trim(), { emitEvent: false }),
    );

    ngMocks.change('ng-mocks-text-editor', ' next ');
    subscription.unsubscribe();

    expect(control.value).toBe('next');
    expect(input.value).toBe('next');
    expect(input.textContent).toBe('next');
  });
});
