import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  RadioControlValueAccessor,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CustomRadioDirective,
      multi: true,
    },
  ],
  selector: 'input[customRadio]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CustomRadioDirective implements ControlValueAccessor {
  public onChange: (value: boolean) => void = () => undefined;

  public registerOnChange(callback: (value: boolean) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(): void {}

  public writeValue(): void {}
}

describe('ng-mocks-change:radio-local-provider', () => {
  // View Engine cannot register a directive and a separate provider
  // for its token on the same node.
  if (
    !(
      CustomRadioDirective as typeof CustomRadioDirective & {
        ɵdir?: unknown;
      }
    ).ɵdir
  ) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in CustomRadioDirective).toBe(false);
    });

    return;
  }

  it('reads the bound option without constructing a local provider for the radio directive', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      declarations: [CustomRadioDirective],
      imports: [ReactiveFormsModule],
    }).overrideDirective(RadioControlValueAccessor, {
      set: {
        providers: [
          {
            provide: RadioControlValueAccessor,
            useFactory: () => {
              calls += 1;
              return { value: 'unrelated' };
            },
          },
        ],
      },
    });
    const control = new FormControl(true);
    MockRender(
      `<input customRadio type="radio" [value]="false"
      [formControl]="control">`,
      { control },
    );
    const radio = ngMocks.find(CustomRadioDirective);
    expect(ngMocks.get(radio, NgControl).valueAccessor).toBe(
      ngMocks.get(radio, CustomRadioDirective),
    );
    expect(calls).toBe(0);

    ngMocks.change(radio, true);

    expect(radio.nativeElement.checked).toBe(true);
    expect(control.value).toBe(false);
    expect(control.dirty).toBe(true);
    expect(calls).toBe(0);
    expect(radio.injector.get(RadioControlValueAccessor).value).toBe(
      'unrelated',
    );
    expect(calls).toBe(1);
  });
});
