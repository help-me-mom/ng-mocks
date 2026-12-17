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

  it('preserves a numeric value through a plain select change and blur', () => {
    const values: Array<string | number> = [];
    MockRender(
      `<select (input)="record($event)" (change)="record($event)" (blur)="record($event)">
        <option value="1">One</option>
      </select>`,
      {
        record: (event: Event) =>
          values.push((event.target as HTMLSelectElement).value),
      },
    );

    ngMocks.change('select', 1);

    expect(values).toEqual([1, 1, 1]);
    expect(ngMocks.find('select').nativeElement.value).toBe('1');
  });

  it('reports the option selected by index during a plain select edit', () => {
    MockRender(`<select>
      <option value="first">First</option>
      <option value="second">Second</option>
    </select>`);
    const select = ngMocks.find<HTMLSelectElement>('select');
    const element = select.nativeElement;
    const values: string[] = [];
    element.addEventListener('input', () => {
      values.push(element.value);
      element.selectedIndex = 1;
    });
    element.addEventListener('change', () =>
      values.push(element.value),
    );
    element.addEventListener('blur', () =>
      values.push(element.value),
    );

    ngMocks.change(select, 'missing');

    expect(values).toEqual(['missing', 'second', 'second']);
    expect(element.selectedIndex).toBe(1);
    expect(element.value).toBe('second');
    expect(
      Object.getOwnPropertyDescriptor(element, 'value'),
    ).toBeUndefined();
  });

  it('applies each plain select write before the next listener runs', () => {
    MockRender(`<select>
      <option value="first">First</option>
      <option value="second">Second</option>
    </select>`);
    const select = ngMocks.find<HTMLSelectElement>('select');
    const element = select.nativeElement;
    const prototype = Object.getPrototypeOf(element);
    const selections: number[] = [];
    element.addEventListener('input', () => {
      element.value = 'second';
      selections.push(element.selectedIndex);
    });
    element.addEventListener('change', () => {
      selections.push(element.selectedIndex);
      // The final selection must survive restoration of the native setter.
      element.selectedIndex = 0;
    });
    element.addEventListener('blur', () =>
      selections.push(element.selectedIndex),
    );

    ngMocks.change(select, 'missing');

    expect(selections).toEqual([1, 1, 0]);
    expect(Object.getPrototypeOf(element) === prototype).toBe(true);
    expect(element.selectedIndex).toBe(0);
    expect(element.value).toBe('first');
  });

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

  it('keeps an unmatched string that starts with an existing option ID', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);
    component.choice.setValue('0');
    const changes: Array<string | null> = [];
    const subscription = component.choice.valueChanges.subscribe(
      value => changes.push(value),
    );

    // ID 0 belongs to '1'. This value does not name either option.
    ngMocks.change(select, '0: missing');
    fixture.detectChanges();
    expect(component.choice.value).toBe('0: missing');
    expect(select.nativeNode.selectedIndex).toBe(-1);
    expect(component.choice.dirty).toBe(true);
    expect(component.choice.touched).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(select.nativeNode, 'value'),
    ).toBeUndefined();

    ngMocks.change(select, '1');
    fixture.detectChanges();
    subscription.unsubscribe();
    expect(changes).toEqual(['0: missing', '1']);
    expect(select.nativeNode.selectedIndex).toBe(0);
  });

  it('passes a missing numeric string through a named callback', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal([
      'formControl',
      component.selected,
    ]);
    const accessor = select.injector.get(SelectControlValueAccessor);
    const before = Object.getOwnPropertyDescriptor(
      accessor,
      '_getOptionValue',
    );

    ngMocks.change(select, '0', 'onChange');
    fixture.detectChanges();

    expect(select.injector.get(NgControl).value).toBe('0');
    expect(select.nativeNode.selectedIndex).toBe(-1);
    expect(component.selected.touched).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(accessor, '_getOptionValue'),
    ).toEqual(before);
  });

  it('decodes an option selected by an input listener and restores the accessor', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);
    const accessor = select.injector.get(SelectControlValueAccessor);
    const element: HTMLSelectElement = select.nativeNode;
    const decode = Object.getOwnPropertyDescriptor(
      SelectControlValueAccessor.prototype,
      '_getOptionValue',
    )!;
    Object.defineProperty(accessor, '_getOptionValue', decode);
    let inputSelection = -1;
    element.addEventListener('input', () => {
      element.value = element.options[1].value;
      inputSelection = element.selectedIndex;
    });

    ngMocks.change(select, '0: missing');
    fixture.detectChanges();

    expect(inputSelection).toBe(1);
    expect(component.choice.value).toBe('0');
    expect(element.selectedIndex).toBe(1);
    expect(
      Object.getOwnPropertyDescriptor(accessor, '_getOptionValue'),
    ).toEqual(decode);
  });

  it('uses the selection made by an input listener before the change event', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);
    const element: HTMLSelectElement = select.nativeNode;
    const selections: number[] = [];
    const changes: Array<string | null> = [];
    const subscription = component.choice.valueChanges.subscribe(
      value => changes.push(value),
    );
    element.addEventListener('input', () => {
      element.selectedIndex = 1;
      selections.push(element.selectedIndex);
    });
    // Angular 5's DOM types accept a boolean capture argument.
    const capture = true;
    element.addEventListener(
      'change',
      () => selections.push(element.selectedIndex),
      capture,
    );
    element.addEventListener('blur', () =>
      selections.push(element.selectedIndex),
    );

    ngMocks.change(select, '0: missing');
    selections.push(element.selectedIndex);
    fixture.detectChanges();
    subscription.unsubscribe();

    expect(selections).toEqual([1, 1, 1, 1]);
    expect(changes).toEqual(['0']);
    expect(element.selectedIndex).toBe(1);
    expect(component.choice.value).toBe('0');
    expect(element.value).toBe(element.options[1].value);
  });

  it('keeps an input listener selection when the supplied value also matches an option', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const select = ngMocks.reveal(['formControl', component.choice]);
    const element: HTMLSelectElement = select.nativeNode;
    element.addEventListener('input', () => {
      element.selectedIndex = 1;
    });

    ngMocks.change(select, '1');
    fixture.detectChanges();

    expect(component.choice.value).toBe('0');
    expect(element.selectedIndex).toBe(1);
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
