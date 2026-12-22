import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender } from '../../mock-render/mock-render';
import { ngMocks } from '../mock-helper';

@Component({
  selector: 'pending-editor',
  standalone: false,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: Editor, multi: true },
  ],
  host: { '(focusout)': 'leave()' },
  template: ` <input [formControl]="inner" (blur)="onTouched()" /> `,
})
class Editor implements ControlValueAccessor {
  public readonly inner = new FormControl('');
  public report = true;
  public touches = 0;
  public onTouched: () => void = () => undefined;

  public leave(): void {
    if (this.report) {
      this.onTouched();
    }
  }

  public registerOnChange(): void {}

  public registerOnTouched(callback: () => void): void {
    this.onTouched = () => {
      this.touches += 1;
      callback();
    };
  }

  public writeValue(value: string): void {
    this.inner.setValue(value);
  }
}

/**
 * Angular 7 creates the pending touch flag on the first write.
 * Reproduce that starting state on the root compiler and exercise
 * the real form callbacks during a bubbling focusout.
 */
describe('mock-helper.touch:pending touch', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [Editor],
      imports: [ReactiveFormsModule],
    });
  });

  it('lets a parent submit before the host listener returns', () => {
    const control = new FormControl('initial', {
      updateOn: 'submit',
    });
    MockRender(
      `<form #group="ngForm" [formGroup]="form"
          (focusout)="group.onSubmit($event)">
        <pending-editor formControlName="name"></pending-editor>
      </form>`,
      { form: new FormGroup({ name: control }) },
    );
    const editor = ngMocks.find(Editor);
    Reflect.deleteProperty(control, '_pendingTouched');

    ngMocks.touch(editor);

    expect(control.touched).toBe(true);
    expect(editor.componentInstance.touches).toBe(1);
    expect(editor.componentInstance.inner.untouched).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(control, '_pendingTouched'),
    ).toEqual({
      value: true,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  });

  it('keeps a parent reset after the host reported a touch', () => {
    const control = new FormControl('initial');
    MockRender(
      `<div (focusout)="control.markAsUntouched()">
        <pending-editor [formControl]="control"></pending-editor>
      </div>`,
      { control },
    );
    const editor = ngMocks.find(Editor);

    ngMocks.touch(editor);

    expect(editor.componentInstance.touches).toBe(1);
    expect(control.untouched).toBe(true);
    expect(control.value).toBe('initial');
  });

  it('keeps projected blur handlers outside the editor interaction', () => {
    TestBed.overrideComponent(Editor, {
      set: { template: '<ng-content></ng-content>' },
    });
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<pending-editor [formControl]="control">
        <input (blur)="events.push($event.type)" />
      </pending-editor>`,
      { control, events },
    );

    ngMocks.touch(Editor);

    expect(events).toEqual([]);
    expect(control.touched).toBe(true);
    expect(ngMocks.find(Editor).componentInstance.touches).toBe(1);
  });

  it('does not leave an observer when focusout only updates the host', () => {
    const control = new FormControl('initial', {
      updateOn: 'submit',
    });
    MockRender(
      `<form #group="ngForm" [formGroup]="form"
          (focusout)="group.onSubmit($event)">
        <pending-editor formControlName="name"></pending-editor>
      </form>`,
      { form: new FormGroup({ name: control }) },
    );
    const editor = ngMocks.find(Editor);
    editor.componentInstance.report = false;
    Reflect.deleteProperty(control, '_pendingTouched');

    ngMocks.touch(editor);

    expect(control.untouched).toBe(true);
    expect(editor.componentInstance.touches).toBe(1);
    expect(editor.componentInstance.inner.untouched).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(control, '_pendingTouched')
        ?.value,
    ).toBe(true);
    ngMocks.trigger('form', 'submit');
    expect(control.touched).toBe(true);
  });
});
