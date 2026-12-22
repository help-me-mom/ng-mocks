import { DebugElement } from '@angular/core';

import { MockRender } from '../../mock-render/mock-render';
import { ngMocks } from '../mock-helper';

/**
 * The rows share a DOM parent. Reading its children rebuilds all debug nodes.
 * Count the getter calls after selection to isolate the work done by each formatter.
 */
describe('format-handler:performance', () => {
  it('reads the siblings once per call when formatting repeated containers', () => {
    const items = ['one', 'two', 'three', 'four', 'five', 'six'];
    const fixture = MockRender(
      '<div>@for (item of items; track item) {<ng-container #row>{{ item }}</ng-container>}</div>',
      { items },
    );
    const rows = ngMocks.revealAll(fixture, '#row');
    // Angular creates a new DebugElement for each access to node.parent.
    const children = spyOnProperty(
      DebugElement.prototype,
      'childNodes',
      'get',
    ).and.callThrough();

    expect(ngMocks.formatText(rows)).toEqual(items);
    expect(children).toHaveBeenCalledTimes(1);
    children.calls.reset();
    expect(ngMocks.formatHtml(rows)).toEqual(items);
    expect(children).toHaveBeenCalledTimes(1);
  });
});
