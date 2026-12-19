import {
  Directive,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  public constructor(
    public readonly templateRef: TemplateRef<object>,
    public readonly viewContainerRef: ViewContainerRef,
  ) {}
}

describe('ng-mocks-crawl:embedded text', () => {
  beforeEach(() => MockBuilder(TargetDirective));

  it('keeps only the container text at the component root', () => {
    const fixture = MockRender(
      'before<ng-container #group>inside</ng-container>after',
    );

    expect(
      ngMocks.formatText(ngMocks.reveal(fixture, '#group')),
    ).toBe('inside');
  });

  it('keeps only the nested text with its container', () => {
    const fixture = MockRender(
      '<div><ng-template target #body>before<ng-container #inner>inside</ng-container>after</ng-template></div>',
    );
    const target = ngMocks.findInstance(fixture, TargetDirective);
    target.viewContainerRef.createEmbeddedView(target.templateRef);
    fixture.detectChanges();

    expect(
      ngMocks.formatText(ngMocks.reveal(fixture, '#inner')),
    ).toBe('inside');
    expect(ngMocks.formatText(ngMocks.reveal(fixture, '#body'))).toBe(
      'beforeinsideafter',
    );
  });
});
