import { Component, Directive, NgModule } from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[type=radio][customRadio]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: {
    '(change)': 'changeValue($event.target.value)',
    '(blur)': 'onTouched()',
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaDirective,
      multi: true,
    },
  ],
})
class CvaDirective implements ControlValueAccessor {
  public value = '';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;

  public writeValue(value: string): void {
    this.value = value;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public changeValue(value: string): void {
    this.value = value;
    this.onChange(value);
  }
}

@Component({
  selector: 'target-ng-mocks-change-radio-custom',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <input
      customRadio
      type="radio"
      value="option"
      [formControl]="control"
    />
  `,
})
class TargetComponent {
  public readonly control = new FormControl('current');
}

@NgModule({
  declarations: [TargetComponent, CvaDirective],
  imports: [ReactiveFormsModule],
})
class TargetModule {}

describe('ng-mocks-change:radio-custom', () => {
  beforeEach(() =>
    MockBuilder(TargetComponent, TargetModule)
      .keep(ReactiveFormsModule)
      .keep(CvaDirective),
  );

  it('keeps native selection when a change callback is named', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.control;
    const radio = ngMocks.find(CvaDirective);
    const values: Array<string | null> = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value),
    );

    ngMocks.change(radio, true, 'onChange');
    subscription.unsubscribe();

    expect(radio.nativeElement.checked).toBe(true);
    expect(values).toEqual(['option']);
    expect(control.touched).toBe(true);
  });

  it('keeps native blur when a touch callback is named', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.control;
    const radio = ngMocks.find(CvaDirective);
    let blurs = 0;
    radio.nativeElement.addEventListener('blur', () => {
      blurs += 1;
    });

    ngMocks.touch(radio, 'onTouched');

    expect(blurs).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('reads the option after focus changes the native value', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.control;
    const radio = ngMocks.find(CvaDirective);
    radio.nativeElement.addEventListener('focus', () => {
      radio.nativeElement.value = 'updated';
    });

    ngMocks.change(radio, true);

    expect(control.value).toBe('updated');
    expect(radio.nativeElement.value).toBe('updated');
  });

  it('uses the native option instead of a custom accessor current value', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const radio = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(radio, CvaDirective);

    expect(ngMocks.get(radio, NgControl).valueAccessor).toBe(
      accessor,
    );
    // A custom accessor's value can represent its current model, not its option.
    expect(accessor.value).toBe('current');
    expect(radio.nativeElement.value).toBe('option');
    expect(radio.nativeElement.checked).toBe(false);

    ngMocks.change(radio, true);
    fixture.detectChanges();

    expect(component.control.value).toBe('option');
    expect(accessor.value).toBe('option');
    expect(radio.nativeElement.checked).toBe(true);
    expect(radio.nativeElement.value).toBe('option');
  });

  it('preserves nonboolean value events for a custom native radio accessor', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const radio = ngMocks.find(CvaDirective);
    const accessor = ngMocks.get(radio, CvaDirective);

    ngMocks.change(radio, 'updated');
    fixture.detectChanges();

    expect(component.control.value).toBe('updated');
    expect(accessor.value).toBe('updated');
    expect(radio.nativeElement.value).toBe('updated');
    expect(radio.nativeElement.checked).toBe(false);
  });
});

describe('ng-mocks-change:radio-custom:mock', () => {
  beforeEach(() =>
    MockBuilder(TargetComponent, TargetModule)
      .keep(ReactiveFormsModule)
      .mock(CvaDirective),
  );

  it('passes a bound false option to the mock when selected', () => {
    const control = new FormControl(true);
    MockRender(
      `<input customRadio type="radio" [value]="false"
      [formControl]="control">`,
      { control },
    );
    const radio = ngMocks.find(CvaDirective);
    const nativeValue = radio.nativeElement.value;

    ngMocks.change(radio, true);

    expect(control.value).toBe(false);
    expect(radio.nativeElement.checked).toBe(true);
    expect(radio.nativeElement.value).toBe(nativeValue);
  });

  it('keeps the typed option when the native value is also bound', () => {
    const control = new FormControl(true);
    MockRender(
      `<input customRadio type="radio" [value]="false"
      [attr.value]="'native'" [formControl]="control">`,
      { control },
    );
    const radio = ngMocks.find(CvaDirective);

    ngMocks.change(radio, true);

    expect(control.value).toBe(false);
    expect(radio.nativeElement.checked).toBe(true);
    expect(radio.nativeElement.value).toBe('native');
  });

  it('uses the bound option when it overrides a static value', () => {
    const option = { id: 1 };
    const control = new FormControl({ id: 0 });
    MockRender(
      `<input customRadio type="radio" value="native"
      [value]="option" [formControl]="control">`,
      { control, option },
    );
    const radio = ngMocks.find(CvaDirective);

    ngMocks.change(radio, true);

    expect(control.value).toBe(option);
    expect(radio.nativeElement.checked).toBe(true);
    expect(radio.nativeElement.value).toBe('native');
  });

  it('uses the updated static option after focus alongside a value listener', () => {
    const control = new FormControl('current');
    MockRender(
      `<input customRadio type="radio" value="Option"
      (value)="observe()" [formControl]="control">`,
      { control, observe: () => undefined },
    );
    const radio = ngMocks.find(CvaDirective);
    radio.nativeElement.addEventListener('focus', () => {
      radio.nativeElement.value = 'updated';
    });

    ngMocks.change(radio, true);

    expect(control.value).toBe('updated');
    expect(radio.nativeElement.value).toBe('updated');
  });

  it('uses the native default for an unrelated value listener', () => {
    const control = new FormControl('current');
    MockRender(
      `<input customRadio type="radio" (value)="observe()"
      [formControl]="control">`,
      { control, observe: () => undefined },
    );
    const radio = ngMocks.find(CvaDirective);

    ngMocks.change(radio, true);

    expect(control.value).toBe('on');
    expect(radio.nativeElement.checked).toBe(true);
  });

  it('uses the native default after focus removes the static option', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.control;
    const radio = ngMocks.find(CvaDirective);
    radio.nativeElement.addEventListener('focus', () => {
      radio.nativeElement.removeAttribute('value');
    });

    ngMocks.change(radio, true);

    expect(control.value).toBe('on');
    expect(radio.nativeElement.checked).toBe(true);
    expect(radio.nativeElement.value).toBe('on');
  });

  it('passes the current option to the mock after focus', () => {
    const control =
      MockRender(TargetComponent).point.componentInstance.control;
    const radio = ngMocks.find(CvaDirective);
    radio.nativeElement.addEventListener('focus', () => {
      radio.nativeElement.value = 'updated';
    });

    ngMocks.change(radio, true);

    expect(control.value).toBe('updated');
    expect(radio.nativeElement.value).toBe('updated');
  });

  it('passes the native option to the mock once', () => {
    const fixture = MockRender(TargetComponent);
    const radio = ngMocks.find(CvaDirective);
    const control = fixture.point.componentInstance.control;
    const values: Array<string | null> = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value),
    );

    ngMocks.change(radio, true);
    fixture.detectChanges();
    subscription.unsubscribe();

    expect(control.value).toBe('option');
    expect(values).toEqual(['option']);
    expect(radio.nativeElement.checked).toBe(true);
    expect(radio.nativeElement.value).toBe('option');
  });

  it('unchecks the radio without making a model edit', () => {
    const fixture = MockRender(TargetComponent);
    const radio = ngMocks.find(CvaDirective);
    const control = fixture.point.componentInstance.control;
    radio.nativeElement.checked = true;

    ngMocks.change(radio, false);
    fixture.detectChanges();

    expect(control.value).toBe('current');
    expect(control.pristine).toBe(true);
    expect(radio.nativeElement.checked).toBe(false);
    expect(radio.nativeElement.value).toBe('option');
  });
});
