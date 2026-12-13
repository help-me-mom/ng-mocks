import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import funcDirectiveIoParse from '../../common/func.directive-io-parse';
import { MockedDebugNode } from '../../mock-render/types';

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
    return expected === (isSignal && typeof input === 'function' ? input() : input);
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

  const { directiveStart, inputs, hostDirectiveInputs } = (
    node.injector as unknown as {
      _tNode: {
        directiveStart: number;
        inputs?: Record<string, Array<number | string>>;
        hostDirectiveInputs?: Record<string, Array<number | string>>;
      };
    }
  )._tNode;
  // Only own entries in Angular's input maps describe declared bindings.
  const nodeInputs = (inputs && Object.prototype.hasOwnProperty.call(inputs, attr) && inputs[attr]) || [];
  const hostInputs =
    (hostDirectiveInputs &&
      Object.prototype.hasOwnProperty.call(hostDirectiveInputs, attr) &&
      hostDirectiveInputs[attr]) ||
    [];
  const inputEntries = [...nodeInputs, ...hostInputs];
  for (let inputIndex = 0; inputIndex < inputEntries.length; inputIndex += 1) {
    const attrIndex = inputEntries[inputIndex];
    // Input flags are numeric too, but fall below the node's directive indices.
    if (typeof attrIndex !== 'number' || attrIndex < directiveStart) {
      continue;
    }

    // Older node tuples store private names; separate host tuples store public aliases.
    const mappedName = inputEntries[inputIndex + 1];
    const isPrivateName = inputIndex < nodeInputs.length && typeof mappedName === 'string';
    let inputName = typeof mappedName === 'string' ? mappedName : attr;
    const instance = (node.injector as { _lView?: Record<number, Record<string, unknown>> })._lView?.[attrIndex];
    let isSignal = false;
    try {
      // A mock has the original prototype, but Angular binds the generated class.
      const mock = instance && Object.getOwnPropertyDescriptor(instance, '__ngMocksCtor')?.value;
      // Resolve the binding before reading. The public alias can name an unrelated getter.
      for (const input of coreReflectDirectiveResolve(mock ?? instance?.constructor).inputs!) {
        const parsed = funcDirectiveIoParse(input);
        if (inputName === (isPrivateName ? parsed.name : parsed.alias || parsed.name)) {
          inputName = parsed.name;
          isSignal = !!parsed.isSignal;
          break;
        }
      }
    } catch {
      // Keep direct property lookup when declaration metadata is unavailable.
    }

    if (matchesInput(instance, inputName, value, isSignal)) {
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
