import { Directive, Input } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[row],[cell]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  @Input() public row = '';
  @Input() public cell = '';
}

describe('ng-mocks-find-template-ref:compound selectors', () => {
  beforeEach(() => MockBuilder(TargetDirective));

  it('selects only the templates with the requested attribute', () => {
    const fixture = MockRender(
      '<ng-template row></ng-template><ng-template #body cell></ng-template>',
    );
    const body = ngMocks.findTemplateRef(fixture, 'body');

    expect(ngMocks.findTemplateRef(fixture, ['cell'])).toEqual(body);
    expect(ngMocks.findTemplateRefs(fixture, ['cell'])).toEqual([
      body,
    ]);
    expect(
      ngMocks.findTemplateRefs(fixture, TargetDirective).length,
    ).toBe(2);
  });
});
