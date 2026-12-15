import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[baseControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: {
    '(input)': 'handleInput($event)',
    '(blur)': 'handleBlur()',
  },
})
class BaseDirective implements ControlValueAccessor {
  public blurs = 0;
  public customChange: (value: string) => void = () => undefined;
  public customTouch: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.customChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.customTouch = callback;
  }

  public writeValue(): void {}

  public handleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customChange(input.value.trim());
  }

  public handleBlur(): void {
    this.blurs += 1;
    this.customTouch();
  }
}

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
  selector: 'input[inheritedControl]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CvaDirective extends BaseDirective {}

describe('ng-mocks-change:inherited callbacks', () => {
  // Only Ivy inherits the host listeners declared on the base directive.
  if (
    !(CvaDirective as typeof CvaDirective & { ɵdir?: unknown }).ɵdir
  ) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in CvaDirective).toBe(false);
    });

    return;
  }

  const template =
    '<input inheritedControl [formControl]="control" />';

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('passes a named change through the inherited input handler', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(CvaDirective);

    ngMocks.change(element, ' updated ', 'customChange');

    expect(element.nativeElement.value).toBe(' updated ');
    expect(control.value).toBe('updated');
    expect(control.touched).toBe(true);
  });

  it('passes a named touch through the inherited blur handler once', () => {
    const control = new FormControl('initial');
    MockRender(template, { control });
    const element = ngMocks.find(CvaDirective);

    ngMocks.touch(element, 'customTouch');

    expect(ngMocks.get(element, CvaDirective).blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });
});
