import nestedCheckChildren from '../crawl/nested-check-children';

import isDebugNode from './is-debug-node';
import isFixture from './is-fixture';
import isText from './is-text';
import { FORMAT_SET, FORMAT_SINGLE } from './types';

export default (handlePrimitives: any) =>
  (html: FORMAT_SINGLE | FORMAT_SET, outer = false) => {
    const join = (nodes: FORMAT_SINGLE[], mode: true | 'container'): string =>
      nodes.map(node => format(node, mode)).join('');

    const format = (value: Text | Comment | FORMAT_SINGLE | FORMAT_SET, mode: boolean | 'container' = false): any => {
      if (Array.isArray(value)) {
        return format(join(value, true));
      }
      if (isFixture(value)) {
        return format(value.debugElement, outer);
      }
      const result = handlePrimitives(format, value, !!mode, mode === 'container');
      if (result !== undefined) {
        return result;
      }

      if (!isDebugNode(value)) {
        return '';
      }
      if (value.nativeNode?.nodeName === '#comment') {
        // A flat childNodes list can already contain the text alongside its container.
        const siblings: FORMAT_SINGLE[] = Array.isArray(html) ? html : [];
        const children = nestedCheckChildren(value).filter(
          child => !isText(child.nativeNode) || siblings.indexOf(child) === -1,
        );
        // Spaces at the edges of a child can separate words in adjacent elements.
        return format(join(children, 'container'), mode === 'container');
      }

      return format(value.nativeNode ?? value.nativeElement, mode);
    };

    return Array.isArray(html) ? html.map(item => format(item, outer)) : format(html, outer);
  };
