import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[row],[cell]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

describe('ng-mocks-find-template-ref:static selectors', () => {
  // Angular 9–11 also run View Engine. It drops static attributes
  // from template anchors when no directive input receives them.
  if (
    !(TargetDirective as typeof TargetDirective & { ɵdir?: unknown })
      .ɵdir
  ) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in TargetDirective).toBe(false);
    });

    return;
  }

  beforeEach(() => MockBuilder(TargetDirective));

  it('distinguishes static selectors without a corresponding input', () => {
    const fixture = MockRender(
      '<ng-template row></ng-template><ng-template #body cell></ng-template>',
    );
    const body = ngMocks.reveal(fixture, '#body');

    expect(ngMocks.revealAll(fixture, ['cell'])).toEqual([body]);
    expect(
      ngMocks.findTemplateRef(fixture, ['cell']).elementRef
        .nativeElement,
    ).toBe(body.nativeNode);
  });
});
