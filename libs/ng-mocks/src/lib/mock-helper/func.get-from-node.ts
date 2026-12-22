import { DebugNode, TemplateRef } from '@angular/core';

import coreInjector from '../common/core.injector';
import { AnyDeclaration, AnyType } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';

import { getDeclaredParent } from './crawl/el-def-get-parent';
import { ParentLookups } from './crawl/nested-check-parent';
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

export interface NodeSearch<T = unknown> {
  instances?: Set<unknown>;
  parent?: DebugNode;
  rootParents?: ParentLookups;
  views?: {
    matches: Map<object, T[]>;
    scanned: Set<unknown[]>;
  };
}

// A crawl and its structural parent probes share one view index for the requested class.
export const createViewSearch = <T>() => ({
  matches: new Map<object, T[]>(),
  scanned: new Set<unknown[]>(),
});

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

export const getFromView = <T>(result: T[], node: DebugNode & Node, proto: AnyType<T>, search?: NodeSearch<T>): T[] => {
  funcGetFromNodeStandard(result, node, proto, search);
  funcGetFromNodeIvy(result, node, proto, search);
  return result;
};

export default <T>(
  result: T[],
  node: DebugNode & Node,
  proto: AnyDeclaration<T>,
  mode: 'all' | 'first' = 'all',
  search?: NodeSearch<T>,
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

  funcGetFromNodeInjector(result, node, proto, mode, search);
  // A successful first-result lookup needs no view scan.
  if (mode === 'first' && result.length > 0) {
    return result;
  }
  if (!isNgDef(proto, 't') && typeof proto !== 'string') {
    getFromView(result, node, proto, search);
  }

  return result;
};
