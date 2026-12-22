import { DebugElement, DebugNode } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';

import { createParentLookup } from './el-def-get-parent';
import nestedCheckChildren from './nested-check-children';

/**
 * Projected roots and outlet views can share a physical parent. Reproduce
 * the older view layouts that the root Angular compiler can no longer emit.
 * The public projection suites exercise the corresponding Angular templates.
 */
describe('el-def-get-parent:projected roots', () => {
  it('keeps unprojected View Engine text under its declared element', () => {
    const body = document.createElement('section');
    const text = new DebugNode(document.createTextNode('inside'));
    body.append(text.nativeNode);
    const parent = { nodeIndex: 0 };
    const marker = { renderElement: body };
    coreDefineProperty(text, 'injector', {
      elDef: parent,
      view: { nodes: [marker] },
    });
    coreDefineProperty(text, '_debugContext', {
      nodeDef: { parent },
    });
    expect(createParentLookup([text], true)(text)).toBe(marker);
  });

  it('keeps a forwarded View Engine slot with the container in its embedded view', () => {
    const anchor = new DebugNode(document.createComment('slot'));
    const element = new DebugElement(document.createElement('span'));
    const text = new DebugNode(document.createTextNode('inside'));
    const outside = new DebugElement(document.createElement('em'));
    const body = document.createElement('section');
    body.append(
      text.nativeNode,
      element.nativeNode,
      anchor.nativeNode,
    );
    const slot = { nodeIndex: 0, childCount: 2 };
    const marker = { renderElement: anchor.nativeNode };
    const host = { nodeIndex: 0, childCount: 1 };
    const owner = { nodeIndex: 0, childCount: 5 };
    const component = 32_768;
    const root = { projectableNodes: [] };
    const source = {
      def: {
        nodes: [
          owner,
          { childCount: 0, ngContentIndex: 1 },
          { childCount: 0, ngContentIndex: 1 },
          { childCount: 0, ngContentIndex: 0 },
          { childCount: 0, ngContentIndex: 1 },
          { childCount: 0, ngContentIndex: 1 },
        ],
      },
      nodes: [
        { renderElement: body },
        { renderElement: element.nativeNode },
        { renderText: text.nativeNode },
        { renderElement: outside.nativeNode },
        {},
        undefined,
      ],
    };
    const parent = {
      def: {
        nodes: [
          host,
          {
            childCount: 0,
            ngContentIndex: 0,
            ngContent: { index: 1 },
          },
        ],
      },
      root,
      parent: source,
      parentNodeDef: { flags: component, parent: owner },
    };
    const view = {
      def: {
        nodes: [
          slot,
          { childCount: 0 },
          { childCount: 0, ngContent: { index: 0 } },
        ],
      },
      nodes: [marker],
      parentNodeDef: { flags: 0 },
      parent: {
        parentNodeDef: { flags: component, parent: host },
        parent,
        root,
      },
    };
    coreDefineProperty(anchor, 'injector', { elDef: slot, view });
    coreDefineProperty(element, 'injector', {
      view: source,
      elDef: { parent: owner, ngContentIndex: 1 },
    });
    coreDefineProperty(element, '_debugContext', {});
    coreDefineProperty(text, 'injector', {
      view: source,
      elDef: owner,
    });
    coreDefineProperty(text, '_debugContext', {
      nodeDef: { parent: owner, ngContentIndex: 1 },
    });
    coreDefineProperty(outside, 'injector', {});
    const lookup = createParentLookup(
      [anchor, element, text, outside],
      true,
    );

    expect(lookup(element)).toBe(marker);
    expect(lookup(text)).toBe(marker);
    expect(lookup(outside)).toBeUndefined();
  });

  it('prefers a factory slot to the view that created the projected text', () => {
    const text = new DebugNode(document.createTextNode('body'));
    const source = new DebugNode(document.createComment('source'));
    const anchor = new DebugNode(document.createComment('slot'));
    const slot = { nodeIndex: 0, childCount: 1 };
    const marker = { renderElement: anchor.nativeNode };
    const view = {
      def: {
        nodes: [slot, { childCount: 0, ngContent: { index: 0 } }],
      },
      nodes: [marker],
      parent: {},
      parentNodeDef: {
        flags: 32_768,
        parent: { nodeIndex: 0, childCount: 0 },
      },
      root: { projectableNodes: [[text.nativeNode]] },
    };
    coreDefineProperty(anchor, 'injector', { elDef: slot, view });
    coreDefineProperty(source, 'injector', {
      get: () => ({
        length: 1,
        get: () => ({ rootNodes: [text.nativeNode] }),
      }),
    });
    coreDefineProperty(text, 'injector', {});
    const lookup = createParentLookup([source, text, anchor], true);

    expect(lookup(text)).toBe(marker);
  });

  it('keeps unassigned children under their debug host outside a component view', () => {
    const host = new DebugElement(document.createElement('div'));
    const anchor = new DebugNode(document.createComment('empty'));
    const node = new DebugElement(document.createElement('i'));
    const elDef = { nodeIndex: 0, childCount: 1 };
    const view = {
      def: {
        nodes: [elDef, { childCount: 0, ngContent: { index: 0 } }],
      },
    };
    coreDefineProperty(anchor, 'injector', { elDef, view });
    coreDefineProperty(host, 'childNodes', [anchor, node]);
    coreDefineProperty(host, 'injector', {});
    coreDefineProperty(node, 'injector', {});

    expect(nestedCheckChildren(host)).toEqual([anchor, node]);
  });

  it('uses the earlier Ivy host position for a projected native node', () => {
    const anchor = new DebugNode(document.createComment('slot'));
    const child = new DebugElement(document.createElement('span'));
    const definition = { index: 0, child: { projection: 0 } };
    const view = [
      anchor.nativeNode,
      { data: [definition] },
      undefined,
      undefined,
      undefined,
      undefined,
      { projection: [[child.nativeNode]] },
    ];
    coreDefineProperty(anchor, 'injector', {
      _tNode: definition,
      _lView: view,
    });
    coreDefineProperty(child, 'injector', {});
    const lookup = createParentLookup([anchor, child], false);

    expect(lookup(child)).toBe(anchor.nativeNode);
  });

  it('leaves an unfilled Ivy slot empty when the parent view is detached', () => {
    const anchor = new DebugNode(document.createComment('slot'));
    const empty = new DebugNode(document.createComment('empty'));
    const other = new DebugNode(document.createComment('outlet'));
    const node = new DebugElement(document.createElement('div'));
    const definition = { index: 0, child: { projection: 0 } };
    coreDefineProperty(anchor, 'injector', {
      _tNode: definition,
      _lView: [anchor.nativeNode, { type: 2, data: [definition] }],
    });
    coreDefineProperty(empty, 'injector', {
      _tNode: definition,
      _lView: [empty.nativeNode, { data: [definition] }],
    });
    coreDefineProperty(other, 'injector', {
      _tNode: { index: 1 },
      _lView: [other.nativeNode, { data: [] }],
    });
    coreDefineProperty(node, 'injector', {});
    const lookup = createParentLookup(
      [anchor, empty, other, node],
      false,
    );

    expect(lookup(node)).toBeUndefined();
  });
});
