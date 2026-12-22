import { MockedDebugNode } from '../../mock-render/types';
import nestedCheckChildren, { ChildGroups } from '../crawl/nested-check-children';

import isDebugNode from './is-debug-node';
import isFixture from './is-fixture';
import { FORMAT_SET, FORMAT_SINGLE } from './types';

const collectContent = (anchor: MockedDebugNode, content: MockedDebugNode[], groups: ChildGroups): void => {
  for (const child of nestedCheckChildren(anchor, true, groups)) {
    if (child.nativeNode.nodeName === '#comment') {
      collectContent(child, content, groups);
    } else {
      content.push(child);
    }
  }
};

interface Selection {
  nodes: FORMAT_SET;
  flat?: Set<FORMAT_SINGLE>;
}

const isFlatList = (
  anchor: MockedDebugNode,
  selection: Selection,
  content: MockedDebugNode[],
  groups: ChildGroups,
): boolean => {
  // A filtered childNodes list retains the parent's order. Check that order
  // once, then check each anchor for content missing from the selection.
  if (!selection.flat) {
    const parent = anchor.parent;
    const siblings = groups.get(parent?.nativeNode)?.siblings ?? parent?.childNodes ?? [];
    let index = 0;
    for (const node of siblings) {
      if (selection.nodes[index] === node) {
        index += 1;
      }
    }
    selection.flat = new Set(index === selection.nodes.length ? selection.nodes : []);
  }
  for (const child of content) {
    if (!selection.flat.has(child)) {
      return false;
    }
  }
  return true;
};

export default (handlePrimitives: any) =>
  (html: FORMAT_SINGLE | FORMAT_SET, outer = false) => {
    const groups: ChildGroups = new Map();
    const formatList = (nodes: FORMAT_SET, mode: boolean | 'container'): string[] => {
      const result: string[] = [];
      const selection = { nodes };
      for (const node of nodes) {
        result.push(format(node, mode, selection));
      }
      return result;
    };

    const format = (
      value: FORMAT_SINGLE | FORMAT_SET,
      mode: boolean | 'container' = false,
      selection?: Selection,
    ): any => {
      if (Array.isArray(value)) {
        return format(formatList(value, true).join(''));
      }
      const result = handlePrimitives(format, value, !!mode, mode === 'container');
      if (result !== undefined) {
        return result;
      }

      if (isFixture(value)) {
        return format(value.debugElement, outer);
      }
      if (!isDebugNode(value)) {
        return '';
      }
      if (value.nativeNode?.nodeName === '#comment') {
        const children: MockedDebugNode[] = [];
        collectContent(value, children, groups);
        // A flat childNodes list includes all rendered content alongside its anchors.
        // A separate selection of part of the content must keep the container intact.
        if (selection && isFlatList(value, selection, children, groups)) {
          return '';
        }
        // Spaces at the edges of a child can separate words in adjacent elements.
        return format(formatList(children, 'container').join(''));
      }

      return format(value.nativeNode ?? value.nativeElement, mode);
    };

    return Array.isArray(html) ? formatList(html, outer) : format(html, outer);
  };
