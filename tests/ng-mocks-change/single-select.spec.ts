import { Component, NgModule } from '@angular/core';
import {
  FormControl,
  NgControl,
  ReactiveFormsModule,
  SelectControlValueAccessor,
} from '@angular/forms';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

interface Option {
  id: number;
}

@Component({
  selector: 'target-ng-mocks-change-single-select',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <select [formControl]="choice">
      <option [ngValue]="'1'">One</option>
      <option [ngValue]="'0'">Zero</option>
    </select>
    <select [formControl]="selected" [compareWith]="compareOptions">
      <option [ngValue]="options[0]">First</option>
      <option [ngValue]="options[1]">Second</option>
    </select>
  `,
})
class TargetComponent {
  public readonly choice = new FormControl('1');
  public readonly options: Option[] = [{ id: 1 }, { id: 2 }];
  public readonly selected = new FormControl(this.options[0]);

  public compareOptions(first: Option, second: Option): boolean {
    return first && second
      ? first.id === second.id
      : first === second;
  }
}

@NgModule({
  declarations: [TargetComponent],
  imports: [ReactiveFormsModule],
})
class TargetModule {}

describe('ng-mocks-change:single-select', () => {
  beforeEach(() =>
    MockBuilder(TargetComponent, TargetModule).keep(
      ReactiveFormsModule,
    ),
  );

  it('distinguishes a string ngValue from an Angular option ID', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);

    // Write after Angular has registered the options.
    component.choice.setValue('1');
    let changes = 0;
    const subscription = component.choice.valueChanges.subscribe(
      () => {
        changes += 1;
      },
    );

    expect(select.injector.get(NgControl).valueAccessor).toBe(
      select.injector.get(SelectControlValueAccessor),
    );
    expect(select.nativeNode.selectedIndex).toBe(0);

    // Angular assigns ID 0 to the first option, but '0' selects the second.
    ngMocks.change(select, '0');
    fixture.detectChanges();
    subscription.unsubscribe();

    expect(component.choice.value).toBe('0');
    expect(changes).toBe(1);
    expect(select.nativeNode.selectedIndex).toBe(1);
    expect(component.choice.dirty).toBe(true);
    expect(component.choice.touched).toBe(true);
    expect(component.selected.value).toBe(component.options[0]);
    expect(component.selected.pristine).toBe(true);
    expect(component.selected.untouched).toBe(true);
  });

  it('uses the native option ID for a named change callback', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);

    component.choice.setValue('1');
    ngMocks.change(select, '0', 'onChange');
    fixture.detectChanges();

    expect(component.choice.value).toBe('0');
    expect(select.nativeNode.selectedIndex).toBe(1);
    expect(component.choice.touched).toBe(true);
  });

  it('returns the option instance matched by compareWith', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal([
      'formControl',
      component.selected,
    ]);

    component.selected.setValue(component.options[0]);
    expect(select.nativeNode.selectedIndex).toBe(0);

    ngMocks.change(select, { id: 2 });
    fixture.detectChanges();

    expect(component.selected.value).toBe(component.options[1]);
    expect(select.nativeNode.selectedIndex).toBe(1);

    component.selected.setValue(component.options[0]);
    fixture.detectChanges();

    expect(select.nativeNode.selectedIndex).toBe(0);
  });

  it('passes unmatched strings through without selecting an option', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);

    ngMocks.change(select, 'missing');
    fixture.detectChanges();

    expect(component.choice.value).toBe('missing');
    expect(select.nativeNode.selectedIndex).toBe(-1);
    expect(
      Object.getOwnPropertyDescriptor(select.nativeNode, 'value'),
    ).toBeUndefined();
  });
});
