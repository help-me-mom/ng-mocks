import { MockedDebugNode } from '../../mock-render/types';

import detectTextNode from './detect-text-node';
import nestedCheckChildren, { ChildGroups } from './nested-check-children';
import nestedCheckParent, { ParentLookups } from './nested-check-parent';

const nestedCheck = (
  node: MockedDebugNode | null | undefined,
  parent: MockedDebugNode | undefined,
  check: (node: MockedDebugNode, parent?: MockedDebugNode) => void | boolean,
  includeTextNode = false,
  groups: ChildGroups = new Map(),
  rootParents?: ParentLookups,
): boolean => {
  if (!node) {
    return false;
  }
  if (!includeTextNode && detectTextNode(node)) {
    return false;
  }
  if (check(node, nestedCheckParent(node, parent, rootParents))) {
    return true;
  }

  for (const childNode of nestedCheckChildren(node, includeTextNode, groups)) {
    if (nestedCheck(childNode, node, check, includeTextNode, groups)) {
      return true;
    }
  }

  return false;
};

export default ((): typeof nestedCheck => nestedCheck)();
