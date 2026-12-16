import { DebugNode } from '@angular/core';

import { AnyType } from '../common/core.types';
import funcGetGlobal from '../common/func.get-global';
import { isNgDef } from '../common/func.is-ng-def';

const detectGatherFlag = (
  gather: boolean,
  el: DebugNode | null,
  node: any,
  nodeType: typeof Node | undefined,
  proto: AnyType<unknown>,
): boolean => {
  // A view container can wrap a component view. Other arrays can be cyclic.
  if (Array.isArray(node)) {
    const host = node[0];
    const target = Array.isArray(host) ? host[0] : host;
    const nativeNode = el?.nativeNode;
    return !!nativeNode && target === nativeNode && (nativeNode.nodeName === '#comment' || isNgDef(proto, 'p'));
  }
  // The same view also contains user instances with arbitrary getters.
  if (!el || !nodeType || !(node instanceof nodeType)) {
    return gather;
  }
  const nodeName = node.nodeName;
  if (nodeName === '#text') {
    // A selected text node can share its DOM parent with other Angular containers.
    return node === el.nativeNode || node.parentNode === el.nativeNode;
  }

  // Property and attribute pipes follow the element itself in the view.
  return node === el.nativeNode && (nodeName === '#comment' || isNgDef(proto, 'p'));
};

const isNotObject = <T>(node: T): boolean => !node || typeof node !== 'object';

const shouldBeScanned = (scanned: Set<any>, node: any): node is any[] => Array.isArray(node) && !scanned.has(node);

const scan = <T>(
  {
    result,
    el,
    nodes,
    normalize,
    proto,
  }: {
    el: DebugNode | null;
    nodes: any[];
    normalize: (item: T) => T;
    proto: AnyType<T>;
    result: T[];
  },
  gatherDefault: boolean,
  scanned: Set<any> = new Set(),
): void => {
  scanned.add(nodes);
  const nodeType = (el?.nativeNode?.ownerDocument?.defaultView ?? funcGetGlobal()).Node;
  let gather = gatherDefault;

  let nodesLength = nodes.length;
  if (nodes.length > 1 && nodes[1] && typeof nodes[1] === 'object' && nodes[1].bindingStartIndex) {
    nodesLength = nodes[1].bindingStartIndex;
  }

  for (let index = 0; index < nodesLength; index += 1) {
    const node = normalize(nodes[index]);
    if (isNotObject(node)) {
      continue;
    }

    if (shouldBeScanned(scanned, node)) {
      scan({ result, el, nodes: node, normalize, proto }, gather, scanned);
    }

    gather = detectGatherFlag(gather, el, node, nodeType, proto);
    if (!gather) {
      continue;
    }

    if (result.indexOf(node) === -1 && node instanceof proto) {
      result.push(node);
    }
  }
};

export default (() => scan)();
