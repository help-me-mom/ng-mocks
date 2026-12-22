import { MockedDebugNode } from '../../mock-render/types';

import elDefCompare from './el-def-compare';
import elDefGetNode from './el-def-get-node';
import elDefGetParent, { createParentLookup } from './el-def-get-parent';

interface ParentLookup {
  lookup: ReturnType<typeof createParentLookup>;
  anchors?: Map<unknown, MockedDebugNode>;
}

export type ParentLookups = Map<Node, ParentLookup>;

const detectParent = (
  node: MockedDebugNode,
  parent: MockedDebugNode | undefined,
  lookups?: ParentLookups,
): MockedDebugNode | undefined => {
  if (parent || !node.parent) {
    return parent;
  }

  const host = node.parent;
  // Several CSS matches can start separate crawls under one projection host.
  let group = lookups?.get(host.nativeNode);
  if (lookups && !group) {
    group = { lookup: createParentLookup(undefined, false) };
    lookups.set(host.nativeNode, group);
  }
  const expected = (group?.lookup ?? elDefGetParent)(node);
  if (!expected) {
    return undefined;
  }
  if (elDefCompare(expected, elDefGetNode(host))) {
    return host;
  }
  if (group?.anchors) {
    return group.anchors.get(expected);
  }
  const anchors = group ? new Map<unknown, MockedDebugNode>() : undefined;
  for (const childNode of host.childNodes || []) {
    const childElDef = elDefGetNode(childNode);
    if (anchors) {
      anchors.set(childElDef, childNode);
    } else if (elDefCompare(expected, childElDef)) {
      return childNode;
    }
  }
  if (group) {
    group.anchors = anchors;
  }
  return anchors?.get(expected);
};

export default ((): typeof detectParent => detectParent)();
