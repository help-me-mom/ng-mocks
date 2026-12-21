import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import funcDirectiveIoParse, { findBinding } from '../../common/func.directive-io-parse';
import { MockedDebugNode } from '../../mock-render/types';
import { getIvyBindings, getIvyBindingTargets } from '../func.parse-provider-tokens-directives';

import { getIvyAttributeNames } from './detect-selectors-from-node';
import funcGetPublicProviderKeys from './func.get-public-provider-keys';
import funcParseInputsAndRequiresAttributes from './func.parse-inputs-and-requires-attributes';

const matchesInput = (
  instance: Record<string, unknown> | undefined,
  name: string,
  expected: unknown,
  isSignal: boolean,
): boolean => {
  try {
    const input = instance?.[name];
    const value = isSignal && typeof input === 'function' ? input() : input;
    // A numeric input transform can return NaN. Keep signed zeros equal.
    return expected === value || Object.is(expected, value);
  } catch {
    // A getter or required signal can be unreadable before the first binding.
    // Another directive can expose the same alias.
    return false;
  }
};

const detectInClassic = (node: MockedDebugNode, attribute: string, value: any): boolean => {
  for (const key of funcGetPublicProviderKeys(node)) {
    const [inputs, expectedAttributes, nodeIndex] = funcParseInputsAndRequiresAttributes(node, key);
    for (const input of inputs) {
      const { name, alias } = funcDirectiveIoParse(input);
      if (attribute !== (alias || name) || expectedAttributes.indexOf(name) === -1) {
        continue;
      }
      if (matchesInput((node.injector as any).view.nodes[nodeIndex].instance, name, value, false)) {
        return true;
      }
    }
  }

  return false;
};

const detectInIvy = (node: MockedDebugNode, attr: string, value: any): boolean => {
  const attrs = (node.injector as { _tNode?: { attrs?: Array<string | number> } })._tNode?.attrs || [];
  if (!getIvyAttributeNames(attrs, node).has(attr)) {
    return false;
  }

  const entries = getIvyBindings(node, 'inputs', attr)!;
  for (const { index, name, privateName } of getIvyBindingTargets(entries, attr)) {
    const instance = entries.instance(index);
    let parsed;
    try {
      const declaration = entries.declaration(index) ?? instance?.constructor;
      // Resolve the binding before reading. The public alias can name an unrelated getter.
      parsed = findBinding(coreReflectDirectiveResolve(declaration).inputs, name, privateName);
    } catch {
      // Keep direct property lookup when declaration metadata is unavailable.
    }

    if (matchesInput(instance, parsed?.name ?? name, value, !!parsed?.isSignal)) {
      return true;
    }
  }

  return false;
};

export default (attribute: string, value: any): ((node: MockedDebugNode) => boolean) =>
  node => {
    if (detectInIvy(node, attribute, value)) {
      return true;
    }

    return detectInClassic(node, attribute, value);
  };
