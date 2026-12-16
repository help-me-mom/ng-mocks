import {
  ChangeDetectorRef,
  DebugNode,
  ElementRef,
  getDebugNode,
  Injector,
  Renderer2,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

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

// Angular creates these references at the node without listing them in providerTokens.
const elementTokens = new Set<unknown>([
  ChangeDetectorRef,
  ElementRef,
  Injector,
  Renderer2,
  TemplateRef,
  ViewContainerRef,
]);

// Ivy supplies newer references through a node factory. Ordinary providers have numeric IDs.
const hasNodeFactory = (token: object): boolean =>
  typeof Object.getOwnPropertyDescriptor(token, '__NG_ELEMENT_ID__')?.value === 'function';

export const isElementToken = (token: unknown): boolean =>
  (typeof token === 'function' && hasNodeFactory(token)) || elementTokens.has(token);

// Root views, including dynamically created components, can have their own external injector.
const inheritsUnregisteredToken = (node: DebugNode, token: unknown): boolean => {
  if (isElementToken(token)) {
    return false;
  }
  const type = getIvyDirectives(node)?.view?.[1]?.type;
  return type === 1 /* Component */ || type === 2; /* Embedded */
};

const getViewEngineView = (node: DebugNode) =>
  (node.injector as { view?: { parent?: unknown; parentNodeDef?: { element?: unknown } } }).view;

const getContainerScope = (node: DebugNode, container: DebugNode): { declared: boolean; outlet?: Injector } => {
  const { element } = getDeclaredParent(node);
  if (element) {
    return { declared: element === container.nativeNode };
  }
  // Embedded roots have no parent within their view. Repeated templates share the
  // anchor definition, so also check the declaration view without assuming its slot.
  const view = getIvyDirectives(node)?.view;
  if (view) {
    const owner = getIvyDirectives(container);
    // Early Ivy stores the link from the anchor to its template.
    if (!owner || !Array.isArray(view) || (view[1].declTNode !== owner.node && owner.node.tViews !== view[1])) {
      return { declared: false };
    }
    // The outlet injector follows the declaration view by six header slots.
    // Shorter headers already contain template nodes at that index.
    const declaration = view.indexOf(owner.view);
    const slot = declaration + 6;
    const declared = declaration !== -1;
    const outlet = declared && slot < view[1].firstChild.index && view[slot];
    // The outlet can also point back to the anchor itself.
    const anchor = outlet && outlet._tNode === owner.node && outlet._lView === owner.view;
    return { declared, outlet: outlet && !anchor ? outlet : undefined };
  }
  const child = getViewEngineView(node);
  const declared =
    !!child?.parentNodeDef &&
    child.parentNodeDef === getElementDefinition(container.injector) &&
    child.parent === getViewEngineView(container);
  return { declared };
};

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
  // Native reference factories require the actual node of the structural parent.
  if (!element && !isElementToken(token)) {
    // Both elements and containers can insert an embedded view under a different injector.
    if (child?.view?.[1]?.type === 2 /* Embedded */ && Array.isArray(child.view)) {
      // Some injectors forward SkipSelf to the outlet. Hide only the local injector
      // on a copy of the view. Ivy uses null for an uninitialized parent slot.
      const inherited: Injector = Object.create(node.injector);
      const view: unknown[] = child.view.slice();
      view[child.node.injectorIndex + 8 /* NodeInjectorOffset.PARENT */] = null;
      coreDefineProperty(inherited, '_lView', view);
      return inherited;
    }
    // View Engine records the declaration anchor on the view. Omit the current element
    // so the injector starts its search in the declaration view.
    const view = getViewEngineView(node);
    if (view && view.parentNodeDef && view.parentNodeDef.element) {
      const inherited: Injector = Object.create(node.injector);
      coreDefineProperty(inherited, 'elDef', undefined);
      return inherited;
    }
  }
  if (child?.node.parent) {
    // Only bypass a private provider for this token. SkipSelf can also skip an outlet's injector.
    const owner = getIvyDirectives(parent);
    const tokens = parent.providerTokens;
    const index = tokens.indexOf(token);
    if (owner && index !== -1 && index < owner.viewProviderCount(tokens.length)) {
      return getPublicInjector(node, child.node.parent);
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

  // Host tokens such as HOST_TAG_NAME belong to each element, even when adjacent tags match.
  if (typeof proto === 'object' && hasNodeFactory(proto)) {
    if (node.nativeNode.nodeType === 1) {
      result.push(node.injector.get(proto));
    }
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
  // An outlet can supply fresh inherited values on every read.
  if (!registered && inheritsUnregisteredToken(node, proto)) {
    return;
  }
  const local = registered && resolveLocalInstance(node, proto, instance);
  if (local !== true) {
    // A DOM parent skips ng-container and the anchors of embedded views.
    const parent = node.nativeNode ? nestedCheckParent(node, undefined) : undefined;
    const container = parent?.nativeNode.nodeName === '#comment' ? parent : undefined;
    // A container can own just the target of an alias. When both nodes register
    // the requested token, only a plural search needs to compare their values.
    const containerTokens = container?.providerTokens ?? [];
    const hasToken = containerTokens.indexOf(proto) !== -1;
    const scope =
      registered && container && (mode === 'first' || !hasToken) ? getContainerScope(node, container) : undefined;
    const localContainer =
      container &&
      scope?.declared &&
      ((hasToken && resolveLocalInstance(container, proto, instance) === true) ||
        (local &&
          (local.target === undefined || containerTokens.indexOf(local.target) !== -1) &&
          resolveLocalInstance(container, local.target, instance) === true));
    // A custom outlet can shadow the anchor. Compare only with that injector to keep the anchor lazy.
    const parentInjector = localContainer ? scope.outlet : getParentWithInjector(node, parent || node.parent, proto);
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
