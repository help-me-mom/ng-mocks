import { ElementRef } from '@angular/core';

import { MockRender } from '../../mock-render/mock-render';
import funcGetFromNode, { NodeSearch } from '../func.get-from-node';
import { ngMocks } from '../mock-helper';

/**
 * Each matching node used to scan all earlier results for duplicates.
 * Count membership scans on the collection passed to the lookup, which the public API allocates internally.
 */
describe('ngMocks.findInstances:result identity', () => {
  it('collects each element reference without rescanning the earlier results', () => {
    MockRender('<ul><li></li><li></li><li></li><li></li></ul>');
    const items = ngMocks.findAll('li');
    const result: ElementRef[] = [];
    const scans = spyOn(result, 'indexOf').and.callThrough();
    const search: NodeSearch = {};

    for (const item of items) {
      funcGetFromNode(result, item, ElementRef, 'all', search);
    }
    const references = ngMocks.findInstances<ElementRef>(
      'li',
      ElementRef,
    );
    expect(result.length).toBe(4);
    expect(references.length).toBe(4);
    for (let index = 0; index < items.length; index += 1) {
      expect(result[index].nativeElement).toBe(
        items[index].nativeElement,
      );
      expect(references[index].nativeElement).toBe(
        items[index].nativeElement,
      );
    }
    expect(scans).not.toHaveBeenCalled();
  });
});
