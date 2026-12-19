import { DebugNode, EmbeddedViewRef, ViewContainerRef } from '@angular/core';

import coreInjector from '../../common/core.injector';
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
    return elDefGetNode(child)?.viewContainer;
  }
  const slot = ivy.view?.[ivy.node.index];
  return Array.isArray(slot) && slot[1] === true ? coreInjector(ViewContainerRef, child.injector) : undefined;
};

type ViewParents = Map<Node, { parent: unknown } | { anchor: DebugNode; index: number }>;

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

// Share the view scan only within one list of siblings. A later crawl can see new or moved views.
export const createParentLookup = (siblings: DebugNode[] | undefined, includeText: boolean) => {
  let parents: ViewParents | undefined;
  const lookup = (node: DebugNode): unknown => {
    const { declared, element } = getDeclaredParent(node);
    // Projected content can render inside a wrapper around ng-content.
    // Follow the rendered parent for elements, but keep structural anchors.
    if (element?.nodeType === 1 && element !== node.nativeNode.parentNode && node.parent) {
      return elDefGetNode(node.parent);
    }
    const direct = declared || getInsertionAnchor(node);
    if (direct) {
      return direct;
    }
    parents = parents || scanViewRefs(siblings || node.parent?.childNodes || [], includeText);
    const match = parents.get(node.nativeNode);
    if (match && 'parent' in match) {
      return match.parent;
    }
    if (match && match.anchor !== node) {
      // An element outlet inserts siblings. They share the outlet's structural parent.
      return match.anchor.nativeNode.nodeName === '#comment' ? elDefGetNode(match.anchor) : lookup(match.anchor);
    }
    return node.parent ? elDefGetNode(node.parent) : undefined;
  };
  return lookup;
};

export default (node: DebugNode) => createParentLookup(undefined, detectTextNode(node))(node);
