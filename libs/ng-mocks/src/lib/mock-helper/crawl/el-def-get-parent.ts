import { DebugNode, EmbeddedViewRef, ViewContainerRef } from '@angular/core';

import coreInjector from '../../common/core.injector';
import { getViewLayout } from '../../common/ng-mocks-runtime-inject-declaration';
import { getIvyDirectives } from '../func.parse-provider-tokens-directives';

import detectTextNode from './detect-text-node';
import elDefGetNode, { unwrapNode } from './el-def-get-node';

const getVcr = (child: DebugNode): undefined | ViewContainerRef => {
  if (child.nativeNode.nodeName === '#comment') {
    return coreInjector(ViewContainerRef, child.injector);
  }
  if (child.nativeNode.nodeType !== 1) {
    return undefined;
  }

  // Injecting ViewContainerRef on an ordinary Ivy element would add a comment to the DOM.
  // View Engine stores the existing container directly on the element data.
  const ivy = getIvyDirectives(child);
  if (!ivy) {
    return elDefGetNode(child).viewContainer;
  }
  const slot = ivy.view?.[ivy.node.index];
  return Array.isArray(slot) && slot[1] === true ? coreInjector(ViewContainerRef, child.injector) : undefined;
};

type ViewParents = Map<Node, { parent: Node } | { anchor: DebugNode; index: number }>;

interface ClassicNode {
  nodeIndex: number;
  childCount: number;
  ngContent?: { index: number };
  ngContentIndex?: number;
}

interface ClassicView {
  def: { nodes: ClassicNode[] };
  nodes: Array<{ renderElement?: Node; renderText?: Node }>;
  root: { projectableNodes: Node[][] };
  parent?: ClassicView;
  parentNodeDef?: { flags: number; parent?: ClassicNode };
}

// View Engine assigns the slot index to the direct children of the component host.
const collectClassicSlot = (parents: Map<Node, DebugNode>, anchor: DebugNode, view: ClassicView, slot: number) => {
  // The slot belongs to the declaring component, even inside a template outlet.
  while (view.parent && view.parentNodeDef && !(view.parentNodeDef.flags & 32_768 /* Component */)) {
    view = view.parent;
  }
  const host = view.parentNodeDef?.parent;
  if (!host || !view.parent) {
    return;
  }
  // A factory supplies native nodes on the root view, outside the host's template.
  if (!view.parent.parent) {
    for (const native of view.root.projectableNodes[slot] ?? []) {
      parents.set(native, anchor);
    }
  }
  for (let i = host.nodeIndex + 1; i <= host.nodeIndex + host.childCount; i += 1) {
    const projected = view.parent.def.nodes[i];
    if (projected.ngContentIndex === slot) {
      if (projected.ngContent) {
        collectClassicSlot(parents, anchor, view.parent, projected.ngContent.index);
      } else {
        const entry = view.parent.nodes[i];
        const native = entry?.renderElement ?? entry?.renderText;
        if (native) {
          parents.set(native, anchor);
        }
      }
    }
    i += projected.childCount;
  }
};

const collectClassicProjection = (parents: Map<Node, DebugNode>, anchor: DebugNode) => {
  const { elDef, view } = anchor.injector as { elDef?: ClassicNode; view?: ClassicView };
  if (!elDef || !view) {
    return;
  }
  for (let i = elDef.nodeIndex + 1; i <= elDef.nodeIndex + elDef.childCount; i += 1) {
    const child = view.def.nodes[i];
    if (child.ngContent) {
      collectClassicSlot(parents, anchor, view, child.ngContent.index);
    }
    i += child.childCount;
  }
};

const collectIvySlot = (parents: Map<Node, DebugNode>, anchor: DebugNode, view: unknown, slot: number) => {
  // An embedded template still projects the declaring component's content.
  while (Array.isArray(view) && view[1].type === 2 /* Embedded */) {
    view = getViewLayout(view).parent;
  }
  if (!Array.isArray(view)) {
    return;
  }
  const slots = view[5]?.projection ?? view[6]?.projection;
  const head = slots?.[slot];
  // Dynamic components accept native nodes. Templates link the projected nodes
  // on the host. A forwarded ng-content points to a slot in the parent view.
  if (Array.isArray(head)) {
    for (const native of head) {
      parents.set(native, anchor);
    }
    return;
  }
  for (let projected = head; projected; projected = projected.projectionNext) {
    if (typeof projected.projection === 'number') {
      collectIvySlot(parents, anchor, view[3], projected.projection);
    } else {
      parents.set(unwrapNode(view[3][projected.index]), anchor);
    }
  }
};

// A projected child and the container around its slot are siblings in the DOM.
// Only the slot's own nodes belong to that container.
const scanProjection = (siblings: DebugNode[]) => {
  const parents = new Map<Node, DebugNode>();
  for (const anchor of siblings) {
    if (anchor.nativeNode.nodeName !== '#comment') {
      continue;
    }
    const ivy = getIvyDirectives(anchor);
    const view: unknown = ivy?.view;
    if (!ivy || !Array.isArray(view)) {
      collectClassicProjection(parents, anchor);
      continue;
    }
    for (let child = view[1].data[ivy.node.index]?.child; child; child = child.next) {
      if (typeof child.projection === 'number') {
        collectIvySlot(parents, anchor, view, child.projection);
      }
    }
  }
  return parents;
};

// Ivy does not attach a view context to text. Look up the text in the anchor's
// own view or in one of the embedded views inserted at that anchor.
const collectTextParents = (parents: ViewParents, text: Set<Node>, view: unknown, anchor?: DebugNode) => {
  if (Array.isArray(view)) {
    const template = view[1];
    for (let slot = template.firstChild?.index; slot < template.bindingStartIndex; slot += 1) {
      if (text.has(view[slot])) {
        const parent = template.data[slot].parent;
        if (parent) {
          parents.set(view[slot], { parent: unwrapNode(view[parent.index]) });
        } else if (anchor) {
          parents.set(view[slot], { anchor, index: -1 });
        }
      }
    }
  }
};

const getInsertionAnchor = (node: DebugNode) => {
  // Ivy inserts control flow views without a public ViewRef. Follow the insertion
  // container so a moved view stays with its outlet when the anchor is a sibling.
  const view = getIvyDirectives(node)?.view;
  const container = view?.[1]?.type === 2 /* Embedded */ ? view[3] : undefined;
  const anchor = Array.isArray(container) && container[1] === true ? container[0] : undefined;
  return anchor?.nodeName === '#comment' && anchor.parentNode === node.nativeNode.parentNode ? anchor : undefined;
};

const scanViewRefs = (siblings: DebugNode[], includeText: boolean): ViewParents => {
  const parents: ViewParents = new Map();
  const text = new Set<Node>();
  if (includeText) {
    for (const node of siblings) {
      if (detectTextNode(node)) {
        text.add(node.nativeNode);
      }
    }
  }
  const seen = new Set<unknown>();
  for (const child of siblings) {
    const vcr = getVcr(child);
    if (!vcr) {
      continue;
    }
    if (text.size > 0) {
      const owner = getIvyDirectives(child)?.view;
      if (!seen.has(owner)) {
        seen.add(owner);
        collectTextParents(parents, text, owner);
      }
    }
    const container = (vcr as { _lContainer?: unknown[] })._lContainer;
    for (let viewIndex = 0; viewIndex < vcr.length; viewIndex += 1) {
      // Active views follow a header whose size varies by Angular version.
      if (text.size > 0 && container) {
        collectTextParents(parents, text, container[container.length - vcr.length + viewIndex], child);
      }
      const ref = vcr.get(viewIndex);
      if (!ref) {
        continue;
      }

      // Nested views can list the same root. Prefer its nearest anchor unless
      // the template already identifies the exact parent of a text node.
      const roots = (ref as EmbeddedViewRef<unknown>).rootNodes;
      for (let index = 0; index < roots.length; index += 1) {
        const current = parents.get(roots[index]);
        if (!current || ('index' in current && index < current.index)) {
          parents.set(roots[index], { anchor: child, index });
        }
      }
    }
  }
  return parents;
};

export const getDeclaredParent = (node: DebugNode & { _debugContext?: unknown }) => {
  const declared = elDefGetNode(node, true);
  const element = declared && node._debugContext ? declared.renderElement : declared;
  return { declared, element };
};

// A projected child can share its DOM parent with a live ngTemplateOutlet.
// Check the assigned slot even when the host and the DOM parent are identical.
const isProjected = (node: DebugNode & { _debugContext?: { nodeDef?: ClassicNode } }) => {
  const { elDef, _tNode } = node.injector as {
    elDef?: ClassicNode;
    _tNode?: { parent?: { projection?: unknown } };
  };
  // View Engine gives text the enclosing element's injector, but the slot belongs to the text itself.
  const definition = node._debugContext?.nodeDef ?? elDef;
  const host = _tNode && _tNode.parent;
  return (definition?.ngContentIndex ?? -1) >= 0 || Array.isArray(host?.projection);
};

// Share the view scan only within one list of siblings. A later crawl can see new or moved views.
export const createParentLookup = (siblings: DebugNode[] | undefined, includeText: boolean) => {
  let parents: ViewParents | undefined;
  let projection: Map<Node, DebugNode> | undefined;
  const lookup = (node: DebugNode): unknown => {
    const { declared, element } = getDeclaredParent(node);
    // Ordinary children already identify their parent. Reading its debug children
    // again for each injector comparison would rebuild the whole sibling list.
    const elementParent = element?.nodeType === 1;
    if (elementParent && element === node.nativeNode.parentNode && !isProjected(node)) {
      return declared;
    }

    siblings = siblings || node.parent?.childNodes || [];
    projection = projection || scanProjection(siblings);
    const container = projection.get(node.nativeNode);
    const direct = declared || getInsertionAnchor(node);
    if (container && direct) {
      // Angular lists the container and the active branch as separate roots.
      // Keep a declared parent or insertion anchor projected into the same slot.
      return projection.get(element ?? direct) === container ? direct : elDefGetNode(container);
    }
    if (direct && !elementParent) {
      return direct;
    }
    // Search the inserted views before falling back to the rendered element.
    parents = parents || scanViewRefs(siblings, includeText);
    const match = parents.get(node.nativeNode);
    if (container && match) {
      const owner = 'parent' in match ? match.parent : match.anchor.nativeNode;
      if (projection.get(owner) !== container) {
        return elDefGetNode(container);
      }
    }
    if (match && 'parent' in match) {
      return match.parent;
    }
    if (match && match.anchor !== node) {
      // An element outlet inserts siblings. They share the outlet's structural parent.
      return match.anchor.nativeNode.nodeName === '#comment' ? elDefGetNode(match.anchor) : lookup(match.anchor);
    }
    const parent = container || node.parent;
    return parent ? elDefGetNode(parent) : undefined;
  };
  return lookup;
};

export default (node: DebugNode) => createParentLookup(undefined, detectTextNode(node))(node);
