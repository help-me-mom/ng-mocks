import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[row],[cell]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

@Directive({
  selector: 'ng-template[row],ng-template[cell]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TemplateDirective {}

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

describe('ng-mocks-find-template-ref:template selectors', () => {
  if (
    !(
      TemplateDirective as typeof TemplateDirective & {
        ɵdir?: unknown;
      }
    ).ɵdir
  ) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in TemplateDirective).toBe(false);
    });

    return;
  }

  beforeEach(() => MockBuilder(TemplateDirective));

  it('matches the template tag on a shorthand anchor', () => {
    // Both anchors belong to ng-template even though Ivy records the inner tag.
    const fixture = MockRender('<div *row></div><span *cell></span>');
    const refs = ngMocks.findTemplateRefs(fixture, TemplateDirective);
    expect(refs.length).toBe(2);
    expect(ngMocks.findTemplateRefs(fixture, ['row'])).toEqual([
      refs[0],
    ]);
    expect(ngMocks.findTemplateRefs(fixture, ['cell'])).toEqual([
      refs[1],
    ]);
    expect(
      ngMocks.findTemplateRef(fixture, ['cell']).elementRef
        .nativeElement,
    ).toBe(refs[1].elementRef.nativeElement);
  });
});
