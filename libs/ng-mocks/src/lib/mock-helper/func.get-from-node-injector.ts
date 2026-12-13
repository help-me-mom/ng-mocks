import { DebugNode, Injector } from '@angular/core';

import coreInjector from '../common/core.injector';
import { AnyDeclaration } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';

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

export default <T>(result: T[], node: DebugNode & Node, proto: AnyDeclaration<T>): void => {
  if (!node.injector || node.injector.constructor.name === 'NullInjector') {
    return;
  }

  // Resolve the requested provider before optional parent probes can consume its error.
  const notFoundValue = {};
  // Pipes found in views can require a node-specific ChangeDetectorRef. Their
  // unrelated module provider is only a fallback probe, as in issue-4344.
  const value =
    isNgDef(proto, 'p') && (!node.providerTokens || node.providerTokens.indexOf(proto) === -1)
      ? coreInjector(proto, node.injector)
      : node.injector.get(proto, notFoundValue);
  const instance = value === notFoundValue ? undefined : value;
  const token = typeof proto === 'string' || isNgDef(proto, 't');
  // Equal primitive values can be independent. A useExisting alias can still
  // resolve to the parent's instance even when the child declares the token.
  const primitive = instance === null || (typeof instance !== 'object' && typeof instance !== 'function');
  // View Engine also reports the enclosing element's providers on text nodes.
  const context = node._debugContext;
  // The directive range identifies actual declarations, unlike arbitrary provider aliases.
  // Checking the parent for those declarations could instantiate an unrelated lazy provider.
  const local =
    (!context || context.nodeDef === context.elDef) &&
    node.providerTokens &&
    node.providerTokens.indexOf(proto) !== -1 &&
    ((token && primitive) ||
      (('_tNode' in node.injector || 'elDef' in node.injector) && getDirectiveTokens(node).indexOf(proto) !== -1));
  const parentInjector = local ? undefined : getParentWithInjector(node.parent);
  const parentInstance = parentInjector ? coreInjector(proto, parentInjector) : undefined;
  // NaN from a parent registration is still inherited.
  if (Object.is(parentInstance, instance)) {
    return;
  }

  // Distinct node providers can supply the same token value.
  if (instance !== undefined && (token || result.indexOf(instance) === -1)) {
    result.push(instance);
  }
};
