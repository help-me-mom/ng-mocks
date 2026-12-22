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
import { withPendingAliases } from '../common/ng-mocks-provider-aliases';
import { getViewLayout } from '../common/ng-mocks-runtime-inject-declaration';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { unwrapNode } from './crawl/el-def-get-node';
import { getDeclaredParent } from './crawl/el-def-get-parent';
import nestedCheckParent from './crawl/nested-check-parent';
import { Node, NodeSearch } from './func.get-from-node';
import { addInstance } from './func.get-from-node-scan';
import getLocalInstance from './func.is-local-instance';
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
  elementTokens.has(token) ||
  ((typeof token === 'function' || (!!token && typeof token === 'object')) && hasNodeFactory(token));

const getViewEngineView = (node: DebugNode) =>
  (node.injector as { view?: { parent?: unknown; parentNodeDef?: { element?: unknown } } }).view;

type InjectorWithFlags = Injector & {
  get(token: unknown, fallback: unknown, flags: number): unknown;
};

// Custom injectors may expose getters with the same names as Angular's internal fields.
export const readInjectorField = (injector: Injector, key: string) =>
  helperExtractPropertyDescriptor(injector, key)?.value;

// Walk the declaration tree up to the view with the outlet injector.
// The rendered parent can skip containers or belong to an unrelated insertion site.
const getProviderParent = (node: DebugNode, boundary: unknown) => {
  const { element } = getDeclaredParent(node);
  if (element) {
    return getDebugNode(element);
  }
  const view = getIvyDirectives(node)!.view!;
  const { parent } = getViewLayout(view);
  if (view === boundary || !Array.isArray(parent)) {
    return undefined;
  }
  // Embedded views point to their template. Component views store the native host directly.
  const anchor = view[1].declTNode;
  return getDebugNode(anchor ? unwrapNode(parent[anchor.index]) : view[0]);
};

const readProvider = (injector: Injector, token: AnyDeclaration<unknown>, optionalPipe: boolean, missing: object) =>
  optionalPipe ? coreInjector(token, injector, missing) : injector.get(token, missing);

// Injector.create can delegate through several parents. A custom injector can
// also store values in a map without using Angular's parent chain.
export const getOutletChain = <T extends Injector>(outlet: T) => {
  const chain = new Set<T>();
  let current = outlet;
  while (readInjectorField(current, 'records') instanceof Map) {
    const parent = readInjectorField(current, 'parent');
    if (!parent || chain.has(current)) {
      break;
    }
    chain.add(current);
    current = parent;
  }
  return { chain, current };
};

// A custom outlet can supply a fresh value on each call. Probe each outlet once without
// falling through to the module or bypassing a nearer provider.
const probeCustomOutlets = (view: unknown, node: DebugNode, token: AnyDeclaration<unknown>): void => {
  while (Array.isArray(view) && view[1].type !== 0 /* Root */) {
    const { parent, embedded } = getViewLayout(view);
    // Early Ivy has template nodes at the same index as the outlet slot.
    const outlet = embedded < view[1].firstChild.index && view[embedded];
    if (outlet) {
      const { chain, current } = getOutletChain(outlet);
      for (const injector of chain) {
        // A missing token can have a null record after a previous lookup.
        if (readInjectorField(injector, 'records').get(token)) {
          return;
        }
      }
      for (
        let parentNode = getProviderParent(node, view);
        parentNode;
        parentNode = getProviderParent(parentNode, view)
      ) {
        if (parentNode.providerTokens.indexOf(token) !== -1) {
          return;
        }
      }
      const anchor = readInjectorField(current, '_tNode');
      if (anchor) {
        // The outlet can delegate to the insertion node. Continue from that node
        // without resolving providers outside the search.
        const owner = readInjectorField(current, '_lView');
        node = getDebugNode(unwrapNode(owner[anchor.index]))!;
        if (node.providerTokens.indexOf(token) !== -1) {
          return;
        }
        view = owner;
        continue;
      }
      const missing = {};
      if (readProvider(current, token, isNgDef(token, 'p'), missing) !== missing) {
        return;
      }
    }
    view = parent;
  }
};

// An outlet can delegate to the anchor through one or more Injector.create parents.
// In that case compare only the providers between the child and the anchor.
const getOutletInjector = (outlet: InjectorWithFlags, anchor: Injector): Injector | undefined => {
  const { chain, current } = getOutletChain(outlet);
  // An outlet can inherit both anchor fields and still override get.
  if (
    readInjectorField(current, '_tNode') !== readInjectorField(anchor, '_tNode') ||
    readInjectorField(current, '_lView') !== readInjectorField(anchor, '_lView') ||
    readInjectorField(current, 'get') !== readInjectorField(anchor, 'get')
  ) {
    return outlet;
  }
  if (chain.size === 0) {
    return undefined;
  }
  return {
    get: (token, fallback) => {
      for (const injector of chain) {
        const value = injector.get(token, fallback, 2 /* Self */);
        if (value !== fallback) {
          return value;
        }
      }
      return fallback;
    },
  };
};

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
    return { declared, outlet: outlet ? getOutletInjector(outlet, container.injector) : undefined };
  }
  const child = getViewEngineView(node);
  const declared =
    !!child?.parentNodeDef &&
    child.parentNodeDef === getElementDefinition(container.injector) &&
    child.parent === getViewEngineView(container);
  return { declared };
};

const getPublicInjector = (node: DebugNode, parent: object): Injector => {
  const injector = node.injector as InjectorWithFlags;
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

// A missing provider must not match an explicitly provided undefined.
const matchesInjector = (injector: Injector | undefined, token: unknown, instance: unknown): boolean =>
  !!injector && Object.is(instance, coreInjector(token, injector, {}));

// A native alias can belong to the requested node or its structural parent.
const resolveLocalInstance = (
  node: DebugNode,
  token: unknown,
  instance: unknown,
  tokens: unknown[],
  injector = node.injector,
) => {
  const local = getLocalInstance(node, token, instance, tokens, injector);
  return typeof local === 'boolean' ? local : isElementToken(local.target) || local;
};

const matchesParent = (
  node: DebugNode,
  proto: AnyDeclaration<unknown>,
  instance: unknown,
  {
    injector,
    registered,
    optionalPipe,
    mode,
    search,
  }: {
    injector: Injector;
    registered: unknown[] | undefined;
    optionalPipe: boolean;
    mode: 'all' | 'first';
    search?: NodeSearch;
  },
): boolean => {
  // Looking up the native container creates its anchor. Probing a parent
  // would insert an unrelated comment into the DOM.
  if (!registered && proto === ViewContainerRef && getIvyDirectives(node)) {
    return false;
  }
  const local = registered && resolveLocalInstance(node, proto, instance, registered, injector);
  if (local === true) {
    return false;
  }

  // The crawl knows each child's parent. A fallback probe of the container
  // itself can use the same sibling lookup to find the container's parent.
  const parent = node.nativeNode ? nestedCheckParent(node, search?.parent, search?.rootParents) : undefined;
  const scope = registered && parent?.nativeNode.nodeName === '#comment' ? getContainerScope(node, parent) : undefined;
  if (parent && scope?.declared) {
    const tokens = parent.providerTokens;
    const hasToken = tokens.indexOf(proto) !== -1;
    if (hasToken && mode === 'all') {
      // The search includes the anchor. Resolve it first so an outlet that delegates
      // to the anchor cannot consume its factory error during the optional comparison.
      const anchor = parent.injector.get(proto, {});
      return Object.is(instance, scope.outlet ? coreInjector(proto, scope.outlet, anchor) : anchor);
    }

    return withPendingAliases(getIvyDirectives(parent)?.view, () => {
      // The container can own the requested token or just the target of an alias.
      const ownsToken = hasToken && resolveLocalInstance(parent, proto, instance, tokens) === true;
      const hasTarget = local && (local.target === undefined || tokens.indexOf(local.target) !== -1);
      if (ownsToken || (hasTarget && resolveLocalInstance(parent, local.target, instance, tokens) === true)) {
        // Only a custom outlet can shadow the local value. Keep the anchor lazy.
        return matchesInjector(scope.outlet, proto, instance);
      }
      return matchesInjector(getParentWithInjector(node, parent, proto), proto, instance);
    });
  }

  const parentInjector = getParentWithInjector(node, parent || node.parent, proto);
  // The fixture root also owns module token values, including undefined.
  if (!registered && instance === undefined && (optionalPipe || !node.nativeNode || parentInjector)) {
    return true;
  }
  return matchesInjector(parentInjector, proto, instance);
};

export default <T>(
  result: T[],
  node: DebugNode & Node,
  proto: AnyDeclaration<T>,
  mode: 'all' | 'first' = 'all',
  search?: NodeSearch,
): void => {
  const injector = node.injector;
  if (!injector || injector.constructor.name === 'NullInjector') {
    return;
  }

  // Host tokens such as HOST_TAG_NAME belong to each element, even when adjacent tags match.
  if (typeof proto === 'object' && hasNodeFactory(proto)) {
    if (node.nativeNode.nodeType === 1) {
      result.push(injector.get(proto));
    }
    return;
  }

  const tokens = node.providerTokens;
  const listed = tokens && tokens.indexOf(proto) !== -1;
  // View Engine also reports the enclosing element's providers on text nodes.
  const context = node._debugContext;
  const registered = listed && (!context || context.nodeDef === context.elDef) ? tokens : undefined;
  // Root views can own external providers. In ordinary child views an unlisted token
  // belongs to an ancestor. Do not start its factory during a scoped search.
  const unlisted = !registered && !isElementToken(proto);
  const view = unlisted ? getIvyDirectives(node)?.view : undefined;
  const type = view?.[1]?.type;
  const inherited =
    type === 1 /* Component */ || type === 2 /* Embedded */ || (unlisted && !!getViewEngineView(node)?.parent);
  if (inherited) {
    probeCustomOutlets(view, node, proto);
    return;
  }

  // Resolve the requested provider before optional parent probes can consume its error.
  const notFoundValue = {};
  // Pipes found in views can require a node-specific ChangeDetectorRef. Their
  // unrelated module provider is only a fallback probe, as in issue-4344.
  const optionalPipe = !listed && isNgDef(proto, 'p');
  const instance = readProvider(injector, proto, optionalPipe, notFoundValue);
  // View Engine returns null when this element has no container, even if its parent has one.
  if (instance === notFoundValue || (!registered && proto === ViewContainerRef && instance === null)) {
    return;
  }
  if (matchesParent(node, proto, instance, { injector, registered, optionalPipe, mode, search })) {
    return;
  }

  // Distinct node providers can supply the same token value.
  const token = typeof proto === 'string' || isNgDef(proto, 't');
  if (token) {
    result.push(instance);
  } else {
    addInstance(result, instance, mode === 'all' ? search : undefined);
  }
};
