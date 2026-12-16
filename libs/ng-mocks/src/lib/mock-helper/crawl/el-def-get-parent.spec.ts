import { DebugElement, DebugNode } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';

import elDefGetParent from './el-def-get-parent';

describe('el-def-get-parent', () => {
  it('uses the parent instance of a View Engine node', () => {
    const parent = {};
    const node = new DebugElement(document.createElement('span'));
    // The root runner uses Ivy. Supply the View Engine injector shape directly.
    coreDefineProperty(node, 'injector', {
      elDef: { parent: { nodeIndex: 1 } },
      view: { nodes: [{}, parent] },
    });

    expect(elDefGetParent(node)).toBe(parent);
  });

  it('uses the containing element for a View Engine text node', () => {
    const container = {};
    const node = new DebugNode(document.createTextNode('inside'));
    // View Engine has already walked from the text to its containing element for the injector.
    const element = { nodeIndex: 1, parent: { nodeIndex: 0 } };
    coreDefineProperty(node, '_debugContext', {
      nodeDef: { parent: element },
    });
    coreDefineProperty(node, 'injector', {
      elDef: element,
      view: { nodes: [{}, container] },
    });

    expect(elDefGetParent(node)).toBe(container);
  });

  it('uses the rendered parent of a projected View Engine element', () => {
    const node = new DebugElement(document.createElement('span'));
    const wrapper = new DebugElement(
      document.createElement('section'),
    );
    wrapper.nativeElement.append(node.nativeElement);
    const declared = { renderElement: document.createElement('div') };
    const rendered = { renderElement: wrapper.nativeElement };
    coreDefineProperty(node, '_debugContext', {
      nodeDef: { parent: { nodeIndex: 0 } },
    });
    coreDefineProperty(node, 'injector', {
      view: { nodes: [declared] },
    });
    coreDefineProperty(node, 'parent', wrapper);
    coreDefineProperty(wrapper, 'injector', {
      elDef: { nodeIndex: 0 },
      view: { nodes: [rendered] },
    });

    expect(elDefGetParent(node)).toBe(rendered);
  });

  it('reads each embedded view once and selects the smallest root index', () => {
    const node = new DebugElement(document.createElement('span'));
    const parent = new DebugElement(document.createElement('div'));
    const first = new DebugNode(document.createComment('first'));
    const second = new DebugNode(document.createComment('second'));
    const firstDefinition = {};
    const secondDefinition = {};
    let firstReads = 0;
    let secondReads = 0;
    const firstView = {
      get rootNodes() {
        firstReads += 1;

        return [document.createTextNode('before'), node.nativeNode];
      },
    };
    const secondView = {
      get rootNodes() {
        secondReads += 1;

        return [node.nativeNode];
      },
    };
    coreDefineProperty(node, 'injector', { _tNode: {} });
    coreDefineProperty(node, 'parent', parent);
    coreDefineProperty(parent, 'childNodes', [first, node, second]);
    coreDefineProperty(first, 'injector', {
      _tNode: firstDefinition,
      get: () => ({
        length: 2,
        get: (index: number) => (index === 0 ? null : firstView),
      }),
    });
    coreDefineProperty(second, 'injector', {
      _tNode: secondDefinition,
      get: () => ({ length: 1, get: () => secondView }),
    });

    expect(elDefGetParent(node)).toBe(secondDefinition);
    expect(firstReads).toBe(1);
    expect(secondReads).toBe(1);
  });
});
