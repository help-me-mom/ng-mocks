import { Component, ContentChild, TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-component-971',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @ContentChild('header', {} as never)
  public header?: TemplateRef<string>;
}

// @see https://github.com/help-me-mom/ng-mocks/issues/971
describe('issue-971:component', () => {
  afterEach(() => ngMocks.globalWipe(TargetComponent));

  it('reads the current render default for a retained component', () => {
    const retained = MockComponent(TargetComponent);
    ngMocks.defaultConfig(TargetComponent, {
      render: { header: true },
    });
    TestBed.configureTestingModule({ declarations: [retained] });

    const fixture = MockRender(
      '<target-component-971><ng-template #header>title</ng-template></target-component-971>',
    );
    expect(ngMocks.formatText(fixture)).toBe('title');
  });

  it('clears the render default for a retained component', () => {
    ngMocks.defaultConfig(TargetComponent, {
      render: { header: true },
    });
    const retained = MockComponent(TargetComponent);
    ngMocks.globalWipe(TargetComponent);
    TestBed.configureTestingModule({ declarations: [retained] });

    const fixture = MockRender(
      '<target-component-971><ng-template #header>title</ng-template></target-component-971>',
    );
    expect(ngMocks.formatText(fixture)).toBe('');
  });
});
