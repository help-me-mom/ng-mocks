import { DebugElement, DebugNode, EmbeddedViewRef, ViewContainerRef } from '@angular/core';

import coreInjector from '../../common/core.injector';

import elDefGetNode from './el-def-get-node';

const getVcr = (node: any, child: any): undefined | ViewContainerRef => {
  if (node === child) {
    return undefined;
  }
  if (child.nativeNode.nodeName !== '#comment') {
    return undefined;
  }

  return coreInjector(ViewContainerRef, child.injector);
};

const getScanViewRefRootNodes = (node: any, child: any): Array<[number, any]> => {
  const vcr = getVcr(node, child);
  if (!vcr) {
    return [];
  }

  const result: Array<[number, any]> = [];
  for (let vrIndex = 0; vrIndex < vcr.length; vrIndex += 1) {
    const vr = vcr.get(vrIndex);
    if (!vr) {
      continue;
    }

    // Angular rebuilds this array on every getter access.
    const rootNodes = (vr as EmbeddedViewRef<unknown>).rootNodes;
    for (let rnIndex = 0; rnIndex < rootNodes.length; rnIndex += 1) {
      result.push([rnIndex, rootNodes[rnIndex]]);
    }
  }

  return result;
};

const scanViewRef = (node: DebugElement) => {
  let result: any;
  let index: any;

  for (const child of node.parent?.childNodes || []) {
    for (const [rnIndex, rootNode] of getScanViewRefRootNodes(node, child)) {
      if (rootNode === node.nativeNode && (index === undefined || rnIndex < index)) {
        result = elDefGetNode(child);
        index = rnIndex;
      }
    }
  }

  return result;
};

export const getDeclaredParent = (node: DebugNode & { _debugContext?: unknown }) => {
  const declared = elDefGetNode(node, true);
  const element = declared && node._debugContext ? declared.renderElement : declared;
  return { declared, element };
};

export default (node: any) => {
  const { declared, element } = getDeclaredParent(node);
  // Projected content can render inside a wrapper around ng-content.
  // Follow the rendered parent for elements, but keep structural anchors.
  if (element?.nodeType === 1 && element !== node.nativeNode.parentNode && node.parent) {
    return elDefGetNode(node.parent);
  }
  return declared || scanViewRef(node) || (node.parent ? elDefGetNode(node.parent) : undefined);
};
