import { Directive, Self } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  DefaultValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[manualControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: {
    '(input)': 'onChange($event.target.value.trim())',
    '(blur)': 'handleBlur()',
  },
})
class ManualDirective implements ControlValueAccessor {
  public blurs = 0;
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public constructor(@Self() control: NgControl) {
    control.valueAccessor = this;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(): void {}

  public handleBlur(): void {
    this.blurs += 1;
    this.onTouched();
  }
}

describe('ng-mocks-change:manual callbacks', () => {
  const template = '<input manualControl [formControl]="control" />';

  beforeEach(() => {
    // Keep the default listeners. The directive registers directly with NgControl.
    TestBed.configureTestingModule({
      declarations: [ManualDirective],
      imports: [ReactiveFormsModule],
    }).overrideDirective(DefaultValueAccessor, {
      set: { providers: [] },
    });
  });

  it('passes a named change through the registered input listener', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(ManualDirective);
    expect(element.providerTokens.indexOf(NG_VALUE_ACCESSOR)).toBe(
      -1,
    );
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      ngMocks.get(element, ManualDirective),
    );

    ngMocks.change(element, ' updated ', 'onChange');

    expect(element.nativeElement.value).toBe(' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('passes a named touch through the registered blur listener once', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(ManualDirective);

    ngMocks.touch(element, 'onTouched');

    expect(ngMocks.get(element, ManualDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('uses onChange when only unrelated input listeners remain', () => {
    TestBed.overrideDirective(ManualDirective, { set: { host: {} } });
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<input manualControl [formControl]="control"
      (input)="events.push('input')">`,
      { control, events },
    );
    const element = ngMocks.find(ManualDirective);

    ngMocks.change(element, 'updated');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);
    expect(events).toEqual([]);
  });

  it('uses onTouched when only unrelated blur listeners remain', () => {
    TestBed.overrideDirective(ManualDirective, { set: { host: {} } });
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(
      `<input manualControl [formControl]="control"
      (blur)="events.push('blur')">`,
      { control, events },
    );
    const element = ngMocks.find(ManualDirective);

    ngMocks.touch(element);

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(events).toEqual([]);
  });
});
