import { Component, inject, NgModule } from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';
import { jest } from '@jest/globals';
import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Component({
  selector: 'entry-control',
  standalone: false,
  template: '',
})
class ControlComponent implements ControlValueAccessor {
  public value?: string;
  public onChange?: (value: string) => void;
  public onTouched?: () => void;

  public constructor() {
    inject(NgControl, { self: true }).valueAccessor = this;
  }

  public writeValue(value: string): void {
    this.value = value;
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }
}

@Component({
  standalone: false,
  template: '<entry-control [formControl]="control"></entry-control>',
})
class TargetComponent {
  public readonly control = new FormControl('initial', {
    nonNullable: true,
  });
}

@NgModule({
  declarations: [ControlComponent, TargetComponent],
  imports: [ReactiveFormsModule],
  exports: [TargetComponent],
})
class TargetModule {}

describe('package entries:form callbacks', () => {
  beforeEach(() => MockBuilder(TargetComponent, TargetModule));

  it('updates the control when only touch is registered in ESM', () => {
    const fixture = MockRender(TargetComponent);
    const control = fixture.point.componentInstance.control;
    const input = ngMocks.find(ControlComponent);
    const accessor = ngMocks.get(input, NgControl).valueAccessor!;
    let touches = 0;
    accessor.registerOnTouched(() => {
      touches += 1;
    });

    commonJs.ngMocks.touch(input);
    expect(touches).toBe(1);
    expect(control.untouched).toBe(true);

    const values: string[] = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value),
    );
    commonJs.ngMocks.change(input, 'updated');
    subscription.unsubscribe();
    expect(control.value).toBe('updated');
    expect(values).toEqual(['updated']);
    expect(control.pristine).toBe(true);
    expect(touches).toBe(1);
  });

  it('touches the control when only change is registered in ESM', () => {
    const fixture = MockRender(TargetComponent);
    const control = fixture.point.componentInstance.control;
    const input = ngMocks.find(ControlComponent);
    const accessor = ngMocks.get(input, NgControl).valueAccessor!;
    const values: string[] = [];
    accessor.registerOnChange((value: string) => values.push(value));

    commonJs.ngMocks.change(input, 'updated');
    expect(values).toEqual(['updated']);
    expect(control.value).toBe('initial');

    commonJs.ngMocks.touch(input);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(values).toEqual(['updated']);
  });
});
