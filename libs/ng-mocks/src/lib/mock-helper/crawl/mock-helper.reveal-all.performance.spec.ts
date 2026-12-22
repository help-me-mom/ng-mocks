import { DebugElement } from '@angular/core';

import { MockRender } from '../../mock-render/mock-render';
import { ngMocks } from '../mock-helper';

/**
 * Each repeated container needs its own children from the same sibling list.
 * Adding rows should increase the list size without adding more reads.
 */
describe('mock-helper.reveal-all:performance', () => {
  it('shares the sibling scan across repeated containers in one crawl', () => {
    const fixture = MockRender(
      '<div>@for (item of items; track item) {<ng-container #row>{{ item }}</ng-container>}</div>',
      { items: ['one'] },
    );
    const list = ngMocks.find(fixture, 'div');
    const children = spyOnProperty(
      DebugElement.prototype,
      'childNodes',
      'get',
    ).and.callThrough();
    expect(ngMocks.revealAll(list, '#row').length).toBe(1);
    const reads = children.calls.count();

    fixture.componentInstance.items = ['one', 'two', 'three', 'four'];
    fixture.detectChanges();
    children.calls.reset();
    expect(ngMocks.revealAll(list, '#row').length).toBe(4);
    expect(children.calls.count()).toBe(reads);
  });
});
