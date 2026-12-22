import { MockedDebugNode } from '../../mock-render/types';

import detectTextNode from './detect-text-node';
import elDefGetNode from './el-def-get-node';
import { createParentLookup } from './el-def-get-parent';

const indexChildren = (siblings: MockedDebugNode[], host: MockedDebugNode, includeText: boolean) => {
  // MockRender exposes the inserted children on the anchor, omitting the anchor itself.
  const lookup = createParentLookup(host.nativeNode?.nodeName === '#comment' ? undefined : siblings, includeText);
  const byParent = new Map<unknown, MockedDebugNode[]>();
  for (const childNode of siblings) {
    // Text parent discovery can scan every embedded view under a sibling anchor.
    if (!includeText && detectTextNode(childNode)) {
      continue;
    }
    const parent = lookup(childNode) || elDefGetNode(host);
    let children = byParent.get(parent);
    if (!children) {
      children = [];
      byParent.set(parent, children);
    }
    children.push(childNode);
  }
  return { siblings, byParent };
};

// Debug wrappers can change on each access. Share the native parent's index
// only for the current crawl or formatting call, as views can move between calls.
export type ChildGroups = Map<Node, ReturnType<typeof indexChildren>>;

export default (
  node: MockedDebugNode & { childNodes?: MockedDebugNode[] },
  includeText = true,
  groups: ChildGroups = new Map(),
): MockedDebugNode[] => {
  const elDef = elDefGetNode(node);
  if (!elDef) {
    return [];
  }

  const direct = node.childNodes;
  const host = direct ? node : node.parent;
  if (!host) {
    return [];
  }
  let group = groups.get(host.nativeNode);
  if (!group) {
    group = indexChildren(direct || host.childNodes || [], host, includeText);
    groups.set(host.nativeNode, group);
  }
  const children = group.byParent.get(elDef) || [];
  if (node.parent?.name === 'BODY') {
    const childNodes = node.parent.childNodes;
    let start = childNodes.length;
    let end = 0;
    for (let i = childNodes.length - 1; i >= 0; i -= 1) {
      const childNode = childNodes[i];
      if (childNode.nativeNode.nodeName === '#comment') {
        end = i;
      } else if (childNode.nativeNode === node.nativeNode) {
        start = i + 1;
        break;
      }
    }
    return children.concat(childNodes.slice(start, end));
  }

  return children;
};
