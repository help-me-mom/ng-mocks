import { DebugNode, getDebugNode, Injector } from '@angular/core';

import coreDefineProperty from '../common/core.define-property';
import coreInjector from '../common/core.injector';
import { AnyDeclaration } from '../common/core.types';
import { getElementDefinition } from '../common/func.get-view-engine-provider';
import { isNgDef } from '../common/func.is-ng-def';

import { getDeclaredParent } from './crawl/el-def-get-parent';
import nestedCheckParent from './crawl/nested-check-parent';
import { Node } from './func.get-from-node';
import resolveLocalInstance from './func.is-local-instance';
import { getIvyDirectives } from './func.parse-provider-tokens-directives';

const getPublicInjector = (node: DebugNode, parent: object): Injector => {
  const injector = node.injector as Injector & {
    get(token: unknown, fallback: unknown, flags: number): unknown;
  };
  if (injector.get.length >= 3) {
    // SkipSelf (4) keeps the original node, which Angular verifies in embedded views.
    return { get: (token, fallback) => injector.get(token, fallback, 4) };
  }
  // Two-argument Ivy injectors ignore SkipSelf. Start at a node without its own injector.
  const inherited: Injector = Object.create(injector);
  coreDefineProperty(inherited, '_tNode', { parent, injectorIndex: -1 });
  return inherited;
};

const getParentWithInjector = (node: DebugNode, parent: DebugNode | null, token: unknown): Injector | undefined => {
  while (parent?.injector.constructor.name === 'NullInjector') {
    parent = parent.parent;
  }

  if (!parent) {
    return undefined;
  }

  // A wrapper around ng-content is the rendered parent. Providers come from the declaration parent.
  const { element } = getDeclaredParent(node);
  if (element?.nodeType === 1 && element !== parent.nativeNode) {
    parent = getDebugNode(element)!;
  }
  const child = getIvyDirectives(node);
  if (child?.node.parent) {
    // Only bypass a private provider for this token. SkipSelf can also skip an outlet's injector.
    const owner = getIvyDirectives(parent);
    const tokens = parent.providerTokens;
    const index = tokens.indexOf(token);
    if (owner && index !== -1 && index < owner.viewProviderCount(tokens.length)) {
      // Without a local registration the child's injector already sees the inherited value.
      return node.providerTokens.indexOf(token) < 0 ? node.injector : getPublicInjector(node, child.node.parent);
    }
  }
  const injector = parent.injector;
  const host = getElementDefinition(node.injector)?.parent;
  if (host && host === getElementDefinition(injector) && host.element.allProviders !== host.element.publicProviders) {
    // View Engine ignores SkipSelf. Projected children only see the public providers on the host.
    const inherited: Injector = Object.create(injector);
    coreDefineProperty(inherited, 'elDef', {
      ...host,
      element: { ...host.element, allProviders: host.element.publicProviders },
    });
    return inherited;
  }
  return injector;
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
    const parentInjector = localContainer ? undefined : getParentWithInjector(node, parent || node.parent, proto);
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
