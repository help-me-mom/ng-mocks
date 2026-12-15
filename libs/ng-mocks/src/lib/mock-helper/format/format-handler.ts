import nestedCheckChildren from '../crawl/nested-check-children';

import isDebugNode from './is-debug-node';
import isFixture from './is-fixture';
import { FORMAT_SET, FORMAT_SINGLE } from './types';

export default (handlePrimitives: any) =>
  (html: FORMAT_SINGLE | FORMAT_SET, outer = false) => {
    const formatList = (nodes: FORMAT_SET, mode: boolean): string[] => nodes.map(node => format(node, mode, nodes));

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
        // A flat list includes the rendered nodes alongside their anchors. Walk nested
        // anchors even when selected separately, and skip only content already in this list.
        const children = nestedCheckChildren(value).filter(
          child => child.nativeNode.nodeName === '#comment' || !siblings || siblings.indexOf(child) === -1,
        );
        // Spaces at the edges of a child can separate words in adjacent elements.
        return format(children.map(child => format(child, 'container', siblings)).join(''), mode === 'container');
      }

      return format(value.nativeNode ?? value.nativeElement, mode);
    };

    return Array.isArray(html) ? formatList(html, outer) : format(html, outer);
  };
