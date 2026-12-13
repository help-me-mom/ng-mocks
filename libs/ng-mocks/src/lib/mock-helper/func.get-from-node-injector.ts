import { DebugNode, Injector } from '@angular/core';

import coreInjector from '../common/core.injector';
import { AnyDeclaration } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';

import nestedCheckParent from './crawl/nested-check-parent';
import { Node } from './func.get-from-node';
import { getDirectiveTokens } from './func.parse-provider-tokens-directives';

const getParentWithInjector = (node: (DebugNode & Node) | null): Injector | undefined => {
  let parent: DebugNode | null = node;
  while (parent?.injector.constructor.name === 'NullInjector') {
    parent = parent.parent;
  }

  if (parent) {
    return parent.injector;
  }

  return undefined;
};

export default <T>(
  result: T[],
  node: DebugNode & Node,
  proto: AnyDeclaration<T>,
  mode: 'all' | 'first' = 'all',
): void => {
  if (!node.injector || node.injector.constructor.name === 'NullInjector') {
    return;
  }

  // Resolve the requested provider before optional parent probes can consume its error.
  const notFoundValue = {};
  // Pipes found in views can require a node-specific ChangeDetectorRef. Their
  // unrelated module provider is only a fallback probe, as in issue-4344.
  const instance =
    isNgDef(proto, 'p') && (!node.providerTokens || node.providerTokens.indexOf(proto) === -1)
      ? coreInjector(proto, node.injector)
      : node.injector.get(proto, notFoundValue);
  if (instance === notFoundValue) {
    return;
  }
  const token = typeof proto === 'string' || isNgDef(proto, 't');
  // Equal primitive values can be independent. A useExisting alias can still
  // resolve to the parent's instance even when the child declares the token.
  const primitive = instance === null || (typeof instance !== 'object' && typeof instance !== 'function');
  // View Engine also reports the enclosing element's providers on text nodes.
  const context = node._debugContext;
  // The directive range identifies actual declarations, unlike arbitrary provider aliases.
  // Checking the parent for those declarations could instantiate an unrelated lazy provider.
  const registered =
    (!context || context.nodeDef === context.elDef) && node.providerTokens && node.providerTokens.indexOf(proto) !== -1;
  const local =
    registered &&
    ((token && primitive) ||
      (('_tNode' in node.injector || 'elDef' in node.injector) && getDirectiveTokens(node).indexOf(proto) !== -1));
  if (!local) {
    // A DOM parent skips ng-container and the anchors of embedded views.
    const checkContainer = token && (!registered || mode === 'all');
    const parent = checkContainer && node.nativeNode && nestedCheckParent(node, undefined);
    const parentInjector = getParentWithInjector(parent || node.parent);
    // The fixture root also owns module token values, including undefined.
    if (instance === undefined && (!token || !node.nativeNode || parentInjector)) {
      return;
    }
    if (parentInjector) {
      // Plural searches also visit the container. Propagate its first factory error.
      const parentValue =
        mode === 'all' && parent && parent.nativeNode.nodeName === '#comment'
          ? parentInjector.get(proto, notFoundValue)
          : coreInjector(proto, parentInjector);
      if (Object.is(parentValue, instance)) {
        return;
      }
    }
  }

  // Distinct node providers can supply the same token value.
  if (token || result.indexOf(instance) === -1) {
    result.push(instance);
  }
};
