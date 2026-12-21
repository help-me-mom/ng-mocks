import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'toggle-editor',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: ToggleComponent,
      multi: true,
    },
  ],
  template:
    '<button [disabled]="disabled" (click)="onChange(true); onTouched()">Apply</button>',
})
class ToggleComponent implements ControlValueAccessor {
  public disabled = false;
  public onChange: (value: boolean) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public registerOnChange(callback: (value: boolean) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
  }

  public writeValue(): void {}
}

/**
 * A component can disable its inner button while its host still accepts events.
 * Check disabled and enabled accessors, including mocks disabled during focus.
 * An interrupted edit or touch must leave the control unchanged.
 */
describe('ng-mocks-change:disabled component', () => {
  it('leaves a disabled component untouched when only the inner button is disabled', () => {
    TestBed.configureTestingModule({
      declarations: [ToggleComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl({ value: false, disabled: true });
    const other = new FormControl(false);
    MockRender(
      '<toggle-editor [formControl]="control"></toggle-editor><toggle-editor [formControl]="other"></toggle-editor>',
      { control, other },
    );
    const editors = ngMocks.findAll(ToggleComponent);
    const button = ngMocks.find<HTMLButtonElement>(
      editors[0],
      'button',
    );
    expect(button.nativeElement.disabled).toBe(true);
    button.nativeElement.click();

    ngMocks.change(editors[0], true);
    ngMocks.touch(editors[0]);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);

    ngMocks.change(editors[1], true);
    ngMocks.touch(editors[1]);
    expect(other.value).toBe(true);
    expect(other.touched).toBe(true);
  });

  it('respects a control disabled during focus before the mock receives an edit', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(ToggleComponent)],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl(false);
    MockRender(
      '<toggle-editor [formControl]="control" (focus)="control.disable()"></toggle-editor>',
      { control },
    );

    ngMocks.change(ToggleComponent, true);
    expect(control.disabled).toBe(true);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
  });

  it('respects a control disabled during focus before the mock receives a touch', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(ToggleComponent)],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl(false);
    MockRender(
      '<toggle-editor [formControl]="control" (focus)="control.disable()"></toggle-editor>',
      { control },
    );

    ngMocks.touch(ToggleComponent);
    expect(control.disabled).toBe(true);
    expect(control.untouched).toBe(true);
  });

  it('respects disabled and enabled states on a mock accessor', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(ToggleComponent)],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl({ value: false, disabled: true });
    MockRender(
      '<toggle-editor [formControl]="control"></toggle-editor>',
      { control },
    );

    ngMocks.change(ToggleComponent, true);
    ngMocks.touch(ToggleComponent);
    expect(control.value).toBe(false);
    expect(control.pristine).toBe(true);
    expect(control.untouched).toBe(true);

    control.enable();
    ngMocks.change(ToggleComponent, true);
    ngMocks.touch(ToggleComponent);
    expect(control.value).toBe(true);
    expect(control.touched).toBe(true);
  });
});
