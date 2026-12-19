import { Component, ContentChild, TemplateRef } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'cache-render-keys',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @ContentChild('header', {} as never)
  public header?: TemplateRef<string>;

  @ContentChild('footer', {} as never)
  public footer?: TemplateRef<string>;
}

class Blocks {
  [key: string]: boolean;

  public footer = true;

  public get header() {
    return true;
  }
}

describe('MockBuilder:render keys', () => {
  afterEach(ngMocks.reset);

  it('distinguishes a selected block from an inherited option', async () => {
    MockBuilder()
      .mock(TargetComponent, { render: new Blocks() })
      .build();
    await MockBuilder().mock(TargetComponent, {
      render: { header: true },
    });

    const fixture = MockRender(`<cache-render-keys>
      <ng-template #header>heading</ng-template>
      <ng-template #footer>footer</ng-template>
    </cache-render-keys>`);
    expect(ngMocks.formatText(fixture)).toBe('heading');
  });
});
