import funcDirectiveIoParse from '../../common/func.directive-io-parse';
import stripSelectorExclusions from '../../common/func.strip-selector-exclusions';
import { MockedDebugNode } from '../../mock-render/types';
import funcParseProviderTokensDirectives, { getDirectiveTokens } from '../func.parse-provider-tokens-directives';

import funcGetPublicProviderKeys from './func.get-public-provider-keys';
import funcParseInputsAndRequiresAttributes from './func.parse-inputs-and-requires-attributes';

const collectSelectors = (node: MockedDebugNode): string[] => {
  const selectors: string[] = [];

  for (const token of getDirectiveTokens(node)) {
    const meta = funcParseProviderTokensDirectives(token);
    // Exclusions do not contribute a tag or attribute to the matched directive.
    const selector = meta?.selector && stripSelectorExclusions(meta.selector);
    if (selector && selectors.indexOf(selector) === -1) {
      selectors.push(selector);
    }
  }

  return selectors;
};

const collectAttributesClassic = (node: MockedDebugNode): string[] => {
  const result: string[] = [];

  for (const key of funcGetPublicProviderKeys(node)) {
    const [inputs, expectedAttributes] = funcParseInputsAndRequiresAttributes(node, key);
    for (const input of inputs) {
      const { name, alias } = funcDirectiveIoParse(input);
      const attr = alias || name;
      if (expectedAttributes.indexOf(name) !== -1 && result.indexOf(attr) === -1) {
        result.push(attr);
      }
    }
  }

  return result;
};

// Ivy stores the first template binding in the upper 15 bits of each styling range.
const STYLING_HEAD_SHIFT = 17;

const hasStylingInput = (range: number | undefined, data: unknown[] | undefined): boolean => {
  const key = range && data?.[range >>> STYLING_HEAD_SHIFT];
  // Only a whole map forwarded to an input has a false key. Static styling can wrap it.
  return (Array.isArray(key) ? key[1] : key) === false;
};

// A static attribute and a binding can refer to the same input.
export const getIvyAttributeNames = (attrs: Array<string | number>, node: MockedDebugNode): Set<string> => {
  const names = new Set<string>();
  const isElement = node.nativeNode?.nodeType === 1;
  const { _tNode, _lView } = node.injector as {
    _tNode?: { classBindings?: number; styleBindings?: number };
    _lView?: { 1?: { data?: unknown[] } };
  };
  const data = _lView?.[1]?.data;
  if (hasStylingInput(_tNode?.classBindings, data)) {
    names.add('class');
  }
  if (hasStylingInput(_tNode?.styleBindings, data)) {
    names.add('style');
  }

  let marker = -1;
  for (let index = 0; index < attrs.length; index += 1) {
    const attr = attrs[index];
    if (typeof attr === 'number') {
      // NamespaceURI and ProjectAs describe one entry without switching sections.
      if (attr === 0 || attr === 5) {
        index += attr === 0 ? 3 : 1;
      } else {
        marker = attr;
        // On a shorthand template the preceding names belong to the inner element.
        if (marker === 4 && !isElement) {
          names.clear();
        }
        // Angular forwards static styling to class and style inputs on elements.
        // The individual CSS names and values are not input names.
        if (isElement && (marker === 1 || marker === 2)) {
          names.add(marker === 1 ? 'class' : 'style');
        }
      }
    } else if (marker === -1) {
      names.add(attr);
      index += 1;
    } else if (marker === 3 || marker === 4 || marker === 6) {
      // Bindings, template and i18n sections store names without values.
      names.add(attr);
    }
  }

  return names;
};

const collectAttributesIvy = (node: MockedDebugNode): string[] => {
  const result: string[] = [];

  const tNode = (
    node.injector as {
      _tNode?: {
        attrs?: Array<string | number>;
        hostDirectiveInputs?: Record<string, unknown> | null;
        inputs?: Record<string, unknown> | null;
      };
    }
  )._tNode;
  if (!tNode) {
    return result;
  }

  for (const attr of getIvyAttributeNames(tNode.attrs || [], node)) {
    // Angular input tables can inherit Object.prototype; only declared bindings count.
    const input = tNode.inputs && Object.prototype.hasOwnProperty.call(tNode.inputs, attr) && tNode.inputs[attr];
    const hostInput =
      tNode.hostDirectiveInputs &&
      Object.prototype.hasOwnProperty.call(tNode.hostDirectiveInputs, attr) &&
      tNode.hostDirectiveInputs[attr];
    if (input || hostInput) {
      result.push(attr);
    }
  }

  return result;
};

export const getBoundInputs = (node: MockedDebugNode): string[] => [
  ...collectAttributesClassic(node),
  ...collectAttributesIvy(node),
];

export default (node: MockedDebugNode): [string[], string[]] => [collectSelectors(node), getBoundInputs(node)];
