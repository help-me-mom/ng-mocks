import { Component, DebugNode, Injector } from '@angular/core';

import { flatten } from '../common/core.helpers';
import coreInjector from '../common/core.injector';
import { AnyDeclaration } from '../common/core.types';
import getViewEngineProvider, { getElementDefinition } from '../common/func.get-view-engine-provider';
import { isNgDef } from '../common/func.is-ng-def';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import nestedCheckParent from './crawl/nested-check-parent';
import { Node } from './func.get-from-node';
import funcParseProviderTokensDirectives, { getDirectiveTokens } from './func.parse-provider-tokens-directives';

const isLocalInstance = (node: DebugNode, token: unknown): boolean => {
  const elDef = getElementDefinition(node.injector);
  if (elDef) {
    // TypeUseExistingProvider can point to an ancestor's instance.
    const provider = getViewEngineProvider(elDef, token);
    return !!provider && !(provider.flags & 2048);
  }
  if (!('_tNode' in node.injector)) {
    return false;
  }
  const directives = getDirectiveTokens(node);
  if (directives.indexOf(token) !== -1) {
    return true;
  }
  // Ivy lists tokens without recipes. Check the effective providers without
  // evaluating getters or creating the parent's instance for a local provider.
  const providers: unknown[] = [];
  let viewProviders: Component['viewProviders'];
  for (const owner of directives) {
    const override = typeof owner === 'function' && resolveTemplateOverride(owner, isNgDef(owner, 'c'), true);
    const meta: Component | undefined = override || funcParseProviderTokensDirectives(owner);
    providers.push(meta?.providers);
    viewProviders = meta?.viewProviders ?? viewProviders;
  }
  // The component's view providers take priority over all ordinary host providers.
  providers.push(viewProviders);
  for (const provider of flatten<unknown>(providers).reverse()) {
    if (provider === token) {
      return true;
    }
    if (
      provider &&
      typeof provider === 'object' &&
      helperExtractPropertyDescriptor(provider, 'provide')?.value === token
    ) {
      return !('useExisting' in provider);
    }
  }

  return false;
};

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
  const optionalPipe = isNgDef(proto, 'p') && (!node.providerTokens || node.providerTokens.indexOf(proto) === -1);
  const instance = optionalPipe ? coreInjector(proto, node.injector) : node.injector.get(proto, notFoundValue);
  if (instance === notFoundValue) {
    return;
  }
  const token = typeof proto === 'string' || isNgDef(proto, 't');
  // View Engine also reports the enclosing element's providers on text nodes.
  const context = node._debugContext;
  const registered =
    (!context || context.nodeDef === context.elDef) && node.providerTokens && node.providerTokens.indexOf(proto) !== -1;
  const primitive = instance === null || (typeof instance !== 'object' && typeof instance !== 'function');
  if (!registered || (!primitive && !isLocalInstance(node, proto))) {
    // A DOM parent skips ng-container and the anchors of embedded views.
    const checkContainer = token && (!registered || mode === 'all');
    const parent = checkContainer && node.nativeNode && nestedCheckParent(node, undefined);
    const parentInjector = getParentWithInjector(parent || node.parent);
    // The fixture root also owns module token values, including undefined.
    if (instance === undefined && (optionalPipe || !node.nativeNode || parentInjector)) {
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
