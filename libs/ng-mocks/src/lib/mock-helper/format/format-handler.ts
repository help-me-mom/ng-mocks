import { MockedDebugNode } from '../../mock-render/types';
import nestedCheckChildren from '../crawl/nested-check-children';

import isDebugNode from './is-debug-node';
import isFixture from './is-fixture';
import { FORMAT_SET, FORMAT_SINGLE } from './types';

const collectContent = (anchor: MockedDebugNode, content: MockedDebugNode[]): void => {
  for (const child of nestedCheckChildren(anchor)) {
    if (child.nativeNode.nodeName === '#comment') {
      collectContent(child, content);
    } else {
      content.push(child);
    }
  }
};

const isFlatList = (anchor: MockedDebugNode, nodes: FORMAT_SET, content: MockedDebugNode[]): boolean => {
  // A filtered childNodes list retains the parent's order. The position of
  // an anchor relative to its content differs between View Engine and Ivy.
  const remaining = new Set(content);
  let index = 0;
  for (const node of anchor.parent?.childNodes ?? []) {
    if (nodes[index] === node) {
      remaining.delete(node);
      index += 1;
    }
  }
  return index === nodes.length && remaining.size === 0;
};

export default (handlePrimitives: any) =>
  (html: FORMAT_SINGLE | FORMAT_SET, outer = false) => {
    const formatList = (nodes: FORMAT_SET, mode: boolean | 'container'): string[] => {
      const result: string[] = [];
      for (const node of nodes) {
        result.push(format(node, mode, nodes));
      }
      return result;
    };

    const format = (
      value: FORMAT_SINGLE | FORMAT_SET,
      mode: boolean | 'container' = false,
      siblings?: FORMAT_SET,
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
        collectContent(value, children);
        // A flat childNodes list includes all rendered content alongside its anchors.
        // A separate selection of part of the content must keep the container intact.
        if (siblings && isFlatList(value, siblings, children)) {
          return '';
        }
        // Spaces at the edges of a child can separate words in adjacent elements.
        return format(formatList(children, 'container').join(''));
      }

      return format(value.nativeNode ?? value.nativeElement, mode);
    };

    return Array.isArray(html) ? formatList(html, outer) : format(html, outer);
  };
