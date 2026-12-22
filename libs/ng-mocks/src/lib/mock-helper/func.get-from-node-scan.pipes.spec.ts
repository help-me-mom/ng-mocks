import { DebugElement, Pipe, PipeTransform } from '@angular/core';

import coreDefineProperty from '../common/core.define-property';

import { createViewSearch } from './func.get-from-node';
import scan from './func.get-from-node-scan';
import scanClassic from './func.get-from-node-standard';

@Pipe({ name: 'title' })
class Title implements PipeTransform {
  public transform(value: string) {
    return value;
  }
}

/**
 * The root compiler uses Ivy. Check View Engine's inserted-view list and
 * the per-search identity index used by the shared embedded-pipes regression.
 */
describe('func.get-from-node-scan:pipe views', () => {
  it('retains the first pipe when its inserted view was already scanned', () => {
    const node = new DebugElement(document.createElement('div'));
    const title = new Title();
    const text = document.createTextNode('inside');
    node.nativeElement.append(text);
    const embedded = {
      nodes: [{ renderText: text }, { instance: title }],
    };
    const views = createViewSearch<Title>();
    const anchor = {
      renderElement: document.createComment('outlet'),
      viewContainer: { _embeddedViews: [embedded] },
    };
    coreDefineProperty(node, '_debugContext', {
      view: { nodes: [anchor] },
    });
    const result: Title[] = [];
    scanClassic(result, node, Title, { views });
    expect(result).toEqual([title]);

    coreDefineProperty(node, '_debugContext', {
      view: { nodes: [anchor] },
    });
    const repeated: Title[] = [];
    scanClassic(repeated, node, Title, { views });
    expect(repeated).toEqual([title]);
    expect(views.matches.get(text)).toEqual([title]);
  });

  it('ignores a context value in an empty embedded template', () => {
    const result: Title[] = [];
    const views = createViewSearch<Title>();
    const nodes = [
      undefined,
      { type: 2, bindingStartIndex: 4 },
      new Title(),
      undefined,
    ];
    scan(
      {
        el: null,
        nodes,
        normalize: item => item,
        proto: Title,
        result,
        search: { views },
      },
      true,
    );
    expect(result).toEqual([]);
    expect(views.matches.size).toBe(0);
  });
});
