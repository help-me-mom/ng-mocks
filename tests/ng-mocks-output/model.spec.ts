import {
  Component,
  model,
  reflectComponentType,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'quantity-editor',
  standalone: true,
  template: '{{ count() }}',
})
class EditorComponent {
  public readonly count = model(0, { alias: 'quantity' });
}

describe('ng-mocks-output:model', () => {
  // The Angular compiler generates the model output in the spread suites.
  if (!reflectComponentType(EditorComponent)?.outputs.length) {
    it('needs compiled model metadata', () => {
      expect(true).toBeTruthy();
    });

    return;
  }

  beforeEach(() => MockBuilder(EditorComponent));

  it('emits through an aliased model without replacing the signal', () => {
    const values: number[] = [];
    const fixture = MockRender(EditorComponent, {
      quantity: 1,
      quantityChange: (value: number) => values.push(value),
    });
    const target = fixture.point.componentInstance;
    const count = target.count;
    const output = ngMocks.output<number>(
      fixture.point,
      'quantityChange',
    );
    const observed: number[] = [];
    const subscription = output.subscribe((value: number) =>
      observed.push(value),
    );

    output.emit(2);
    output.emit(2);
    subscription.unsubscribe();
    count.set(3);

    expect(target.count).toBe(count);
    expect(count()).toBe(3);
    expect(values).toEqual([2, 3]);
    expect(observed).toEqual([2]);
    expect(ngMocks.output(fixture.point, 'quantityChange')).toBe(
      output,
    );
  });
});
