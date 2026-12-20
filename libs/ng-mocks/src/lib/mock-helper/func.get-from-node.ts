import { DebugNode, TemplateRef } from '@angular/core';

import coreInjector from '../common/core.injector';
import { AnyDeclaration, AnyType } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';

import { getDeclaredParent } from './crawl/el-def-get-parent';
import funcGetFromNodeInjector, { isElementToken } from './func.get-from-node-injector';
import funcGetFromNodeIvy from './func.get-from-node-ivy';
import funcGetFromNodeStandard from './func.get-from-node-standard';

export interface Node {
  _debugContext?: {
    elDef: {
      nodeIndex: number;
    };
    nodeDef: {
      nodeIndex: number;
    };
    nodeIndex: number;
    view: {
      nodes: Array<{
        instance?: any;
        renderElement?: any;
        renderText?: any;
        value?: any;
      }>;
    };
  };
  parent?: (DebugNode & Node) | null;
}

// A separate insertion outlet can supply its own providers. Probing its ancestors can run unrelated factories.
export const isContainerProvider = (
  node: DebugNode,
  parent: DebugNode | undefined,
  token: unknown,
): parent is DebugNode =>
  parent?.nativeNode.nodeName === '#comment' &&
  (parent.providerTokens.indexOf(token) !== -1 ||
    (node.providerTokens.indexOf(token) === -1 &&
      (getDeclaredParent(node).element === parent.nativeNode || isElementToken(token) || isNgDef(token, 'p'))));

export const getFromView = <T>(
  result: T[],
  node: DebugNode & Node,
  proto: AnyType<T>,
  emptyViews?: Set<object>,
): T[] => {
  funcGetFromNodeStandard(result, node, proto);
  funcGetFromNodeIvy(result, node, proto, emptyViews);
  return result;
};

export default <T>(
  result: T[],
  node: DebugNode & Node,
  proto: AnyDeclaration<T>,
  mode: 'all' | 'first' = 'all',
  emptyViews?: Set<object>,
): T[] => {
  // Ivy throws for a missing native TemplateRef even with a fallback. Only a
  // template anchor owns the reference. Named views also store a separate copy.
  if (proto === TemplateRef && node.providerTokens.indexOf(proto) === -1) {
    if (node.nativeNode.nodeName === '#comment') {
      const template = coreInjector(TemplateRef, node.injector);
      if (template?.elementRef.nativeElement === node.nativeNode) {
        result.push(template);
      }
    }
    return result;
  }

  funcGetFromNodeInjector(result, node, proto, mode);
  // Singular lookups already have their result; view scans only add more instances.
  if (mode === 'first' && result.length > 0) {
    return result;
  }
  if (!isNgDef(proto, 't') && typeof proto !== 'string') {
    getFromView(result, node, proto, emptyViews);
  }

  return result;
};
