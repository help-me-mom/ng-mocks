import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[selectedRow]',
  ['standalone' as never]: false,
})
class SelectedRow {}

/**
 * A singular search must continue to the last row when the earlier rows miss.
 * Looking at each sibling must not scan the same view for every row.
 */
describe('ng-mocks-find-instance:siblings', () => {
  it('scans the first item once per lookup and preserves the scoped fallback', () => {
    TestBed.configureTestingModule({ declarations: [SelectedRow] });
    MockRender(`<ul class="pair"><li></li><li></li></ul>
      <ul class="list">
        <li></li><li></li><li></li><li></li>
        <li></li><li></li><li></li><li selectedRow></li>
      </ul>`);
    const pair = ngMocks.find('.pair');
    const list = ngMocks.find('.list');
    const first = ngMocks.find('li').nativeElement;
    const type = first.nodeType;
    const name = first.nodeName;
    let reads = 0;
    let names = 0;
    Object.defineProperty(first, 'nodeType', {
      configurable: true,
      get: () => {
        reads += 1;
        return type;
      },
    });

    Object.defineProperty(first, 'nodeName', {
      configurable: true,
      get: () => {
        names += 1;
        return name;
      },
    });

    expect(
      ngMocks.findInstance(pair, SelectedRow, undefined),
    ).toBeUndefined();
    const pairReads = reads;
    const pairNames = names;
    reads = 0;
    names = 0;
    const selected = ngMocks.findInstance(list, SelectedRow);
    expect(reads).toBeLessThanOrEqual(pairReads);
    expect(names).toBeLessThanOrEqual(pairNames);
    expect(selected).toBe(
      ngMocks.get(ngMocks.find('[selectedRow]'), SelectedRow),
    );
  });
});
