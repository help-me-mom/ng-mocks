import { DebugNode, Injector } from '@angular/core';

import coreInjector from '../common/core.injector';
import { AnyDeclaration } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';

import nestedCheckParent from './crawl/nested-check-parent';
import { Node } from './func.get-from-node';
import resolveLocalInstance from './func.is-local-instance';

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
  const tokens = node.providerTokens;
  const optionalPipe = isNgDef(proto, 'p') && (!tokens || tokens.indexOf(proto) === -1);
  const instance = optionalPipe ? coreInjector(proto, node.injector) : node.injector.get(proto, notFoundValue);
  if (instance === notFoundValue) {
    return;
  }
  const token = typeof proto === 'string' || isNgDef(proto, 't');
  // View Engine also reports the enclosing element's providers on text nodes.
  const context = node._debugContext;
  const registered = (!context || context.nodeDef === context.elDef) && tokens && tokens.indexOf(proto) !== -1;
  const local = registered && resolveLocalInstance(node, proto, instance);
  if (local !== true) {
    // A DOM parent skips ng-container and the anchors of embedded views.
    const parent = node.nativeNode ? nestedCheckParent(node, undefined) : undefined;
    const container = parent?.nativeNode.nodeName === '#comment' ? parent : undefined;
    // A container can own just the target of an alias. When both nodes register
    // the requested token, only a plural search needs to compare their values.
    const containerTokens = container?.providerTokens ?? [];
    const hasToken = containerTokens.indexOf(proto) !== -1;
    const localContainer =
      registered &&
      container &&
      (mode === 'first' || !hasToken) &&
      ((hasToken && resolveLocalInstance(container, proto, instance) === true) ||
        (local &&
          (local.target === undefined || containerTokens.indexOf(local.target) !== -1) &&
          resolveLocalInstance(container, local.target, instance) === true));
    const parentInjector = localContainer ? undefined : getParentWithInjector(parent || node.parent);
    // The fixture root also owns module token values, including undefined.
    if (!registered && instance === undefined && (optionalPipe || !node.nativeNode || parentInjector)) {
      return;
    }
    if (parentInjector) {
      // Plural searches also visit the container. Propagate its first factory error.
      const parentValue =
        mode === 'all' && container
          ? parentInjector.get(proto, notFoundValue)
          : coreInjector(proto, parentInjector, notFoundValue);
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
