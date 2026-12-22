import { Component, ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'deferred-editor',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: DeferredEditor,
      multi: true,
    },
  ],
  host: { '(focusout)': 'onLeave()' },
  template: '<input [formControl]="inner">',
})
class DeferredEditor implements ControlValueAccessor {
  public readonly inner = new FormControl('');
  public touches = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public constructor(private host: ElementRef) {}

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

  public onLeave(): void {
    setTimeout(() => {
      if (!this.host.nativeElement.contains(document.activeElement)) {
        this.onTouched();
      }
    }, 0);
  }
}

/**
 * A composite control can wait for focus to settle before reporting a touch.
 * Its host should commit one pending edit when the user leaves the control.
 */
describe('ng-mocks-touch:deferred focusout', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [DeferredEditor],
      imports: [ReactiveFormsModule],
    });
  });

  it('lets the host finish its focus check before the pending edit commits', async () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(
      '<deferred-editor [formControl]="control"></deferred-editor>',
      { control },
    );
    const editor = ngMocks.find(DeferredEditor);
    ngMocks.change(editor, 'updated');
    expect(control.value).toBe('initial');

    ngMocks.touch(editor);
    expect(control.value).toBe('initial');
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(control.value).toBe('updated');
    expect(editor.componentInstance.touches).toBe(1);
  });
});
