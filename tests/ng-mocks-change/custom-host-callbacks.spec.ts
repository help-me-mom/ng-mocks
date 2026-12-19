import { Component, HostListener } from '@angular/core';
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
      useExisting: CvaComponent,
      multi: true,
    },
  ],
  selector: 'custom-editor',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  host: { '(input)': 'customChange($event.target.value.trim())' },
})
class CvaComponent implements ControlValueAccessor {
  public readonly writes: string[] = [];
  public blurs = 0;
  public customChange: (value: string) => void = () => undefined;
  public customTouch: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.customChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.customTouch = callback;
  }

  public writeValue(value: string): void {
    this.writes.push(value);
  }

  @HostListener('blur')
  public handleBlur(): void {
    this.blurs += 1;
    this.customTouch();
  }
}

describe('ng-mocks-change:custom host callbacks', () => {
  const template =
    '<custom-editor [formControl]="control"></custom-editor>';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaComponent],
      imports: [ReactiveFormsModule],
    });
  });

  it('commits a named change through the input and blur handlers', () => {
    const control = new FormControl('initial', { updateOn: 'blur' });
    MockRender(template, { control });
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );

    // The host trims the edit. Angular commits it only on blur.
    ngMocks.change(element, ' updated ', 'customChange');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
    expect(accessor.blurs).toBe(1);
    expect(accessor.writes).toEqual(['initial']);
  });

  it('passes a named touch through the blur handler once', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(CvaComponent);

    ngMocks.touch(element, 'customTouch');

    expect(ngMocks.get(element, CvaComponent).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
  });
});
