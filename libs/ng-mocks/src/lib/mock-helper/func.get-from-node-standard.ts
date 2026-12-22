import { DebugNode } from '@angular/core';

import { AnyType } from '../common/core.types';

import { Node, NodeSearch } from './func.get-from-node';
import funcGetFromNodeScan from './func.get-from-node-scan';

const normalize = (item: any): any => {
  if (!item || typeof item !== 'object') {
    return item;
  }

  for (const key of ['renderElement', 'renderText', 'instance']) {
    if (item[key]) {
      return item[key];
    }
  }

  return null;
};

export default <T>(
  result: T[],
  node: (DebugNode & Node) | null | undefined,
  proto: AnyType<T>,
  search?: NodeSearch<T>,
): void => {
  if (!node || !node._debugContext) {
    return;
  }

  funcGetFromNodeScan(
    {
      el: node,
      nodes: node._debugContext.view.nodes,
      normalize,
      proto,
      result,
      search,
    },
    true,
  );
};
