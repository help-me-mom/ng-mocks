import {
  Component,
  ContentChild,
  ContentChildren,
  QueryList,
  TemplateRef,
} from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'test-list',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class ListComponent {
  @ContentChild(TemplateRef, {} as never) public body?: TemplateRef<{
    $implicit: string;
  }>;
  @ContentChildren(TemplateRef) public entries?: QueryList<
    TemplateRef<{ $implicit: string }>
  >;
}

describe('mock-component-render:template ref', () => {
  beforeEach(() => MockBuilder().mock(ListComponent));

  it('renders the first template selected by its type', () => {
    const fixture = MockRender(
      '<test-list><ng-template let-item>first {{ item }}</ng-template></test-list>',
    );
    const list = ngMocks.findInstance(ListComponent);
    expect(list.body).toBeDefined();
    if (isMockOf(list, ListComponent, 'c')) {
      list.__render(['body'], 'entry');
    }

    expect(ngMocks.formatText(fixture)).toBe('first entry');
  });

  it('renders the selected item of a TemplateRef query list', () => {
    const fixture = MockRender(
      '<test-list><ng-template>first</ng-template><ng-template let-item>second {{ item }}</ng-template></test-list>',
    );
    const list = ngMocks.findInstance(ListComponent);
    expect(list.entries!.length).toBe(2);
    if (isMockOf(list, ListComponent, 'c')) {
      list.__render(['entries', 1], 'entry');
    }

    expect(ngMocks.formatText(fixture)).toBe('second entry');
  });
});
