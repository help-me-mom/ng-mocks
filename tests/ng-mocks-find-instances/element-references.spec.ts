import { ElementRef } from '@angular/core';

import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Looking up each element reference used to scan the entire view again.
 * The first two items share the same view as all the other matches.
 */
describe('ng-mocks-find-instances:element references', () => {
  it('keeps the references in order without revisiting the first item for each sibling', () => {
    MockRender(`<ul>
      <li class="pair"></li><li class="pair"></li>
      <li></li><li></li><li></li><li></li><li></li><li></li>
    </ul>`);
    const items = ngMocks.findAll('li');
    const first = items[0].nativeElement;
    const type = first.nodeType;
    const name = first.nodeName;
    let reads = 0;
    let nameReads = 0;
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
        nameReads += 1;
        return name;
      },
    });

    const pair = ngMocks.findInstances('li.pair', ElementRef);
    const pairReads = reads;
    const pairNameReads = nameReads;
    expect(pair.length).toBe(2);
    expect(pair[0].nativeElement).toBe(first);
    expect(pair[1].nativeElement).toBe(items[1].nativeElement);

    reads = 0;
    nameReads = 0;
    const references = ngMocks.findInstances('li', ElementRef);
    expect(reads).toBeLessThanOrEqual(pairReads);
    expect(nameReads).toBeLessThanOrEqual(pairNameReads);
    expect(references.length).toBe(8);
    for (let index = 0; index < items.length; index += 1) {
      expect(references[index].nativeElement).toBe(
        items[index].nativeElement,
      );
    }
  });
});
