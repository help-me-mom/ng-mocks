import { CommonModule } from '@angular/common';

import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Ivy exposes the elements inserted by innerHTML as debug nodes.
 * The browser creates those elements without Angular template definitions.
 */
describe('ng-mocks-crawl:innerHTML', () => {
  // View Engine only registers nodes created through Angular's renderer.
  if (!('ɵmod' in CommonModule)) {
    it('visits the host of the HTML in View Engine', () => {
      const fixture = MockRender(
        '<section [innerHTML]="markup"></section>',
        { markup: '<p><b>Yes</b></p>' },
      );
      const section = ngMocks.find(fixture, 'section');
      expect(section.nativeElement.textContent).toBe('Yes');

      const nodes: string[] = [];
      ngMocks.crawl(
        section,
        node => {
          nodes.push(node.nativeNode.nodeName);
        },
        true,
      );
      expect(nodes).toEqual(['SECTION']);
    });

    return;
  }

  it('visits descendants of an HTML element without a template definition', () => {
    const fixture = MockRender(
      '<section [innerHTML]="markup"></section>',
      { markup: '<p><b>Yes</b></p>' },
    );
    const paragraph = ngMocks.find(fixture, 'p');
    const nodes: string[] = [];
    const parents: string[] = [];
    ngMocks.crawl(
      paragraph,
      (node, parent) => {
        nodes.push(node.nativeNode.nodeName);
        if (parent) {
          parents.push(parent.nativeNode.nodeName);
        }
      },
      true,
    );
    expect(nodes).toEqual(['P', 'B', '#text']);
    expect(parents).toEqual(['SECTION', 'P', 'B']);
  });

  it('skips text by default and stops before the next sibling', () => {
    const fixture = MockRender(
      '<section [innerHTML]="markup"></section>',
      { markup: '<p>before<b>Yes</b><i>later</i></p>' },
    );
    const paragraph = ngMocks.find(fixture, 'p');
    const nodes: string[] = [];
    ngMocks.crawl(paragraph, node => {
      nodes.push(node.nativeNode.nodeName);
      return node.nativeNode.nodeName === 'B';
    });
    expect(nodes).toEqual(['P', 'B']);
  });
});
