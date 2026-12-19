import { Component, model } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'listed-editor',
  standalone: true,
  outputs: ['updates: changed'],
  template: '',
})
class EditorComponent {
  public readonly count = model(0);
  // Keep the listed alias separate from the compiler-generated countChange.
  public readonly updates = this.count;
}

describe('ng-mocks-output:listed model', () => {
  beforeEach(() => MockBuilder(EditorComponent));

  it('keeps the original signal intact when it is also a listed output', () => {
    const fixture = MockRender(EditorComponent);
    const modelValue = fixture.point.componentInstance.count;
    const values: number[] = [];
    modelValue.subscribe(value => values.push(value));
    const output = ngMocks.output<number>(fixture.point, 'changed');
    output.emit(5);

    expect(modelValue()).toBe(5);
    expect(values).toEqual([5]);
    expect(fixture.point.componentInstance.count).toBe(modelValue);
    expect(fixture.point.componentInstance.updates).toBe(modelValue);
    expect('emit' in modelValue).toBe(false);
    expect(ngMocks.output(fixture.point, 'changed')).toBe(output);
  });
});
