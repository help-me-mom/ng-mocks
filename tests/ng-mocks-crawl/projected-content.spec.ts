import { Component, DebugNode } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'projection-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<section><ng-content></ng-content></section>',
})
class ProjectionHost {}

describe('ng-mocks-crawl:projected-content', () => {
  beforeEach(() => MockBuilder(ProjectionHost));

  it('visits projected children under the element wrapping ng-content', () => {
    const fixture = MockRender(`
      <projection-host>
        <span></span>
        <ng-container #group><ng-template #body></ng-template></ng-container>
      </projection-host>
    `);
    const section = ngMocks.find(fixture, 'section');
    const span = ngMocks.find(fixture, 'span');
    const children: DebugNode[] = [];

    // Both nodes are declared on the host but rendered inside the section.
    ngMocks.crawl(section, (node, parent) => {
      if (parent === section) {
        children.push(node);
      }
    });

    expect(children.length).toBe(2);
    expect(children[0]).toBe(span);
    expect(ngMocks.revealAll(section, '#group')).toEqual([
      children[1],
    ]);
    expect(ngMocks.findTemplateRefs(section, 'body').length).toBe(1);
    ngMocks.crawl(span, (_, parent) => {
      expect(parent && parent.nativeNode).toBe(section.nativeNode);

      return true;
    });
  });
});
