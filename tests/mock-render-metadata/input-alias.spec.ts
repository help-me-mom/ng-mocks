import { Component, Input } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-dashed-input',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ count }}',
})
class TargetComponent {
  @Input('item-count') public count = 0;
}

describe('mock-render-metadata:input-alias', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('reads the dashed name as one binding in the generated template', () => {
    const params = { 'item-count': 7 };
    const fixture = MockRender(TargetComponent, params);
    expect(fixture.point.componentInstance.count).toBe(7);
    expect(ngMocks.formatText(fixture)).toEqual('7');

    params['item-count'] = 8;
    fixture.detectChanges();
    expect(fixture.point.componentInstance.count).toBe(8);
  });
});
