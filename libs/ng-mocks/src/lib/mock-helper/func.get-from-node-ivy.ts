import { DebugNode } from '@angular/core';

import { AnyType } from '../common/core.types';

import { Node } from './func.get-from-node';
import funcGetFromNodeScan from './func.get-from-node-scan';

// The numeric view ID precedes the optional embedded injector. In the
// earlier layout the preceding slot contains queries instead of the ID.
const matchesView = (view: unknown[], index: number) =>
  typeof view[1] === 'object' && (view[20] === index || view[19] === index);

const detectContextByIndex = (rootView: any, index: number) => {
  if (matchesView(rootView, index)) {
    return rootView;
  }

  for (let i = 21; i < rootView.length; i += 1) {
    const item = rootView[i];
    if (Array.isArray(item) && matchesView(item, index)) {
      return item;
    }
  }

  return undefined;
};

const detectContext = (node: DebugNode): any => {
  let current = node;
  let context = current.nativeNode?.__ngContext__;
  while (context === undefined && current.parent) {
    current = current.parent;
    context = current.nativeNode.__ngContext__;
  }
  if (typeof context !== 'number') {
    return context;
  }
  // welcome to A12 and its optimization
  // https://github.com/angular/angular/pull/41358

  const rootView = (current.injector as any)._lView;
  if (Array.isArray(rootView)) {
    return detectContextByIndex(rootView, context);
  }

  return undefined;
};

const contextToNodes = (context: any): any => (Array.isArray(context) ? context : context?.lView);

export default <T>(
  result: T[],
  node: (DebugNode & Node) | null | undefined,
  proto: AnyType<T>,
  emptyViews?: Set<object>,
): void => {
  if (!node || node._debugContext) {
    return;
  }

  const nodes = contextToNodes(detectContext(node)) || [];
  if (emptyViews?.has(nodes)) {
    return;
  }
  const found = funcGetFromNodeScan(
    {
      el: node,
      nodes,
      normalize: item => item,
      proto,
      result,
    },
    true,
    undefined,
    !!emptyViews,
  );
  if (!found) {
    emptyViews?.add(nodes);
  }
};
