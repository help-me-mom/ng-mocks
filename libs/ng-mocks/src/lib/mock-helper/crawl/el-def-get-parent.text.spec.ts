import { DebugElement, DebugNode } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';

import elDefGetParent from './el-def-get-parent';

describe('el-def-get-parent:embedded text', () => {
  it('uses the public view roots when View Engine has no Ivy slots', () => {
    const node = new DebugNode(document.createTextNode('inside'));
    const parent = new DebugElement(document.createElement('div'));
    const anchor = new DebugNode(document.createComment('anchor'));
    const definition = {};

    // The root runner only provides Ivy. Reproduce the View Engine container shape.
    coreDefineProperty(node, 'injector', { elDef: {} });
    coreDefineProperty(node, 'parent', parent);
    coreDefineProperty(parent, 'childNodes', [node, anchor]);
    coreDefineProperty(anchor, 'injector', {
      elDef: definition,
      get: () => ({
        element: { nativeElement: anchor.nativeNode },
        get: () => ({ rootNodes: [node.nativeNode] }),
        length: 1,
      }),
    });

    expect(elDefGetParent(node)).toBe(definition);
  });
});
