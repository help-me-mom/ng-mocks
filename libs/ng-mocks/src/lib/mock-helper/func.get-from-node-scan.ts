import { DebugNode } from '@angular/core';

import { AnyType } from '../common/core.types';
import funcGetGlobal from '../common/func.get-global';
import { isNgDef } from '../common/func.is-ng-def';

import type { Node as AngularNode, NodeSearch } from './func.get-from-node';

// An injector and the rendered view can both expose the same instance.
// Share one identity index across all nodes of a plural lookup.
export const addInstance = <T>(result: T[], instance: T, search?: NodeSearch) => {
  if (search) {
    const instances = (search.instances ??= new Set(result));
    if (!instances.has(instance)) {
      instances.add(instance);
      result.push(instance);
    }
  } else if (result.indexOf(instance) === -1) {
    result.push(instance);
  }
};

// A direct lookup only needs a yes or no. A crawl retains the binding
// owner so that later nodes can read their own matches in view order.
type Gather = boolean | Node;

const detectGatherFlag = (
  gather: Gather,
  el: DebugNode | null,
  node: any,
  nodeType: typeof Node | undefined,
  pipe: boolean,
  indexed: boolean,
): Gather => {
  // A view container can wrap a component view. Other arrays can be cyclic.
  if (Array.isArray(node)) {
    const host = node[0];
    const target = Array.isArray(host) ? host[0] : host;
    const nativeNode = el?.nativeNode;
    if (!nativeNode || (target !== nativeNode && (!indexed || !nodeType || !(target instanceof nodeType)))) {
      return false;
    }
    return (target.nodeName === '#comment' || pipe) && (indexed ? target : true);
  }
  // The same view also contains user instances with arbitrary getters.
  if (!el || !nodeType || !(node instanceof nodeType)) {
    return gather;
  }
  // Only a text node can contribute an instance to a different selected element.
  if (!indexed && node !== el.nativeNode && node.nodeType !== 3) {
    return false;
  }
  const nodeName = node.nodeName;
  if (nodeName === '#text') {
    // A selected text node can share its DOM parent with other Angular containers.
    return indexed ? node : node === el.nativeNode || node.parentNode === el.nativeNode;
  }

  // Property and attribute pipes follow the element itself in the view.
  return (nodeName === '#comment' || pipe) && (indexed ? node : node === el.nativeNode);
};

const addMatch = <T>(matches: Map<object, T[]>, owner: Node, instance: T) => {
  const entries = matches.get(owner);
  if (entries) {
    entries.push(instance);
  } else {
    matches.set(owner, [instance]);
  }
};

const isNotObject = <T>(node: T): boolean => !node || typeof node !== 'object';

interface Scan<T> {
  el: (DebugNode & AngularNode) | null;
  nodes: any[];
  normalize: (item: T) => T;
  proto: AnyType<T>;
  result: T[];
  search?: NodeSearch<T>;
}

const scan = <T>(
  options: Scan<T>,
  nodes: any[],
  gather: Gather,
  scanned: Set<unknown[]>,
  pipe: boolean,
  matches?: Map<object, T[]>,
): void => {
  const { el, normalize, proto, result, search } = options;
  scanned.add(nodes);
  const nodeType = (el?.nativeNode?.ownerDocument?.defaultView ?? funcGetGlobal()).Node;
  const classicPipes = pipe && el?._debugContext;

  let start = 0;
  let hostIndex = 0;
  let nodesLength = nodes.length;
  let declarations: Array<{ type: unknown; parent?: { index: number } | null } | null> | undefined;
  let children: Array<{ nodes: unknown[]; gather: Gather }> | undefined;
  if (nodes.length > 1 && nodes[1] && typeof nodes[1] === 'object' && nodes[1].bindingStartIndex) {
    nodesLength = nodes[1].bindingStartIndex;
    declarations = nodes[1].data;
    // The header of an embedded view holds its context, including @if aliases.
    if (nodes[1].type === 2 /* Embedded */) {
      start = nodes[1].firstChild?.index ?? nodesLength;
      // A pipe before the first element belongs to the insertion anchor.
      hostIndex = 3;
      gather = detectGatherFlag(false, el, nodes[hostIndex], nodeType, pipe, !!matches);
    }
    // Ivy stores the child view before the pipe on its host attribute.
    if (pipe) {
      children = [];
    }
  }

  for (let index = start; index < nodesLength; index += 1) {
    const declaration = declarations?.[index];
    if (declaration?.type === 128 /* LetDeclaration */) {
      // The following pipes belong to the parent. The slot itself holds user data.
      const owner = nodes[declaration.parent?.index ?? hostIndex];
      gather = detectGatherFlag(false, el, owner, nodeType, pipe, !!matches);
      continue;
    }
    const item = nodes[index];
    const node = normalize(item);
    if (isNotObject(node)) {
      continue;
    }

    // View Engine stores inserted views on the anchor's element data.
    // Visit them before indexing the next text binding on the same parent.
    const embedded = classicPipes && item.viewContainer?._embeddedViews;
    if (embedded) {
      for (const view of embedded) {
        if (!scanned.has(view.nodes)) {
          scan(options, view.nodes, false, scanned, pipe, matches);
        }
      }
    }

    if (Array.isArray(node) && !scanned.has(node)) {
      // Visit inserted views at the container's declaration, before the next
      // text binding. Its header also links to siblings. Keep those deferred
      // so a component's own text cannot precede its host attribute.
      if (children && declaration && node[1] === true /* LContainer */) {
        for (const view of node) {
          if (Array.isArray(view) && view[3] === node && !scanned.has(view)) {
            scan(options, view, gather, scanned, pipe, matches);
          }
        }
      }
      if (children) {
        children.push({ nodes: node, gather });
      } else {
        scan(options, node, gather, scanned, pipe, matches);
      }
    }

    gather = detectGatherFlag(gather, el, node, nodeType, pipe, !!matches);
    if (gather && node instanceof proto) {
      if (matches && gather !== true) {
        addMatch(matches, gather, node);
        // A text binding belongs to the text itself and its DOM parent.
        // A scoped container can include only some of that parent's text.
        const parent = gather.nodeType === 3 ? gather.parentNode : undefined;
        if (parent) {
          addMatch(matches, parent, node);
        }
      } else {
        addInstance(result, node, search);
      }
    }
  }
  if (children) {
    for (const child of children) {
      if (!scanned.has(child.nodes)) {
        scan(options, child.nodes, child.gather, scanned, pipe, matches);
      }
    }
  }
};

export default <T>(options: Scan<T>, gather: boolean): void => {
  const { el, nodes, proto, result, search } = options;
  const views = search?.views;
  // Component views link back to the parent that declares projected content.
  // Share each visited array across all starting nodes of this lookup.
  if (!views?.scanned.has(nodes)) {
    scan(options, nodes, gather, views?.scanned ?? new Set(), isNgDef(proto, 'p'), views?.matches);
  }
  if (views) {
    for (const instance of views.matches.get(el?.nativeNode) ?? []) {
      addInstance(result, instance, search);
    }
  }
};
