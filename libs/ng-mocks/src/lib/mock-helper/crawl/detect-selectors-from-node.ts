import funcDirectiveIoParse from '../../common/func.directive-io-parse';
import stripSelectorExclusions, { selectorExclusion } from '../../common/func.strip-selector-exclusions';
import { anchorInputs } from '../../mock-render/func.binding';
import { MockedDebugNode } from '../../mock-render/types';
import funcParseProviderTokensDirectives, { getDirectiveTokens } from '../func.parse-provider-tokens-directives';

import funcGetPublicProviderKeys from './func.get-public-provider-keys';
import funcParseInputsAndRequiresAttributes from './func.parse-inputs-and-requires-attributes';

interface SelectorAttributes {
  names: Set<string>;
  values: Map<string, string>;
  classes: Set<string>;
  tag?: string;
}

const matchesSelector = (part: string, attrs: SelectorAttributes): boolean => {
  let missing = false;
  const css = part.trim().replace(/\[([^=\]]+)(?:=([^\]]*))?\]/g, (_, name: string, raw?: string) => {
    const value = raw?.replace(/^['"]|['"]$/g, '');
    if (!attrs.names.has(name) || (value && attrs.values.get(name)?.toLowerCase() !== value.toLowerCase())) {
      missing = true;
    }
    return '';
  });
  const [tag, ...classes] = css.split('.');
  const missingClass = classes.some(name => !attrs.classes.has(name.toLowerCase()));
  return !missing && !missingClass && (!tag || tag === attrs.tag);
};

const selectAlternatives = (selector: string, attrs: SelectorAttributes): string => {
  if (selector.indexOf(',') === -1) {
    return stripSelectorExclusions(selector);
  }

  // Match the static declaration. A later class binding can change the DOM.
  const matches = selector.split(/,(?![^[\]]*\])/).filter(part => {
    let excluded = false;
    const positive = part.replace(selectorExclusion, (_, negative: string) => {
      excluded ||= matchesSelector(negative, attrs);
      return '';
    });
    return !excluded && matchesSelector(positive, attrs);
  });

  // View Engine can omit all static attributes from a template anchor.
  return stripSelectorExclusions(matches.join(',') || selector);
};

const collectSelectors = (node: MockedDebugNode, attrs: SelectorAttributes): string[] => {
  const selectors: string[] = [];

  for (const token of getDirectiveTokens(node)) {
    const meta = funcParseProviderTokensDirectives(token);
    // Exclusions do not contribute a tag or attribute to the matched directive.
    const selector = meta?.selector && selectAlternatives(meta.selector, attrs);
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
const getIvyAttributes = (attrs: Array<string | number>, node: MockedDebugNode) => {
  const names = new Set<string>();
  const values = new Map<string, string>();
  const classes = new Set<string>();
  const isElement = node.nativeNode?.nodeType === 1;
  let templateTag: string | undefined;
  const { _tNode, _lView } = node.injector as {
    _tNode?: { classBindings?: number; styleBindings?: number };
    _lView?: { 1?: { data?: unknown[] } };
  };
  const data = _lView?.[1]?.data;
  let hasClass = hasStylingInput(_tNode?.classBindings, data);
  let hasStyle = hasStylingInput(_tNode?.styleBindings, data);
  const inputs = _tNode && !isElement && anchorInputs.get(node.nativeNode);
  if (inputs) {
    hasClass ||= inputs.indexOf('class') !== -1;
    hasStyle ||= inputs.indexOf('style') !== -1;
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
          templateTag = 'ng-template';
          names.clear();
          values.clear();
          classes.clear();
        }
        // Angular forwards static styling to class and style inputs on elements.
        // The individual CSS names and values are not input names.
        hasClass ||= isElement && marker === 1;
        hasStyle ||= isElement && marker === 2;
      }
    } else if (marker === -1) {
      names.add(attr);
      values.set(attr, String(attrs[index + 1]));
      index += 1;
    } else if (marker === 1) {
      classes.add(attr.toLowerCase());
    } else if (marker === 3 || marker === 4 || marker === 6) {
      // Bindings, template and i18n sections store names without values.
      names.add(attr);
    }
  }

  // Ivy forwards styling to inputs without matching attribute selectors.
  const bindings = hasClass || hasStyle ? new Set(names) : names;
  if (hasClass) {
    bindings.add('class');
  }
  if (hasStyle) {
    bindings.add('style');
  }
  return { bindings, names, values, classes, templateTag };
};

export const getIvyAttributeNames = (attrs: Array<string | number>, node: MockedDebugNode): Set<string> =>
  getIvyAttributes(attrs, node).bindings;

interface AttributeInjector {
  elDef?: { element: { name?: string; attrs?: Array<[unknown, string, string]> } };
  _tNode?: {
    value?: string;
    tagName?: string;
    attrs?: Array<string | number>;
    hostDirectiveInputs?: Record<string, unknown> | null;
    inputs?: Record<string, unknown> | null;
  };
}

const collectAttributes = (node: MockedDebugNode) => {
  const inputs = collectAttributesClassic(node);
  const { _tNode: tNode, elDef } = node.injector as AttributeInjector;
  if (!tNode) {
    const names = new Set(inputs);
    const values = new Map<string, string>();
    const classes = new Set<string>();
    for (const [, name, value] of elDef?.element.attrs || []) {
      names.add(name);
      values.set(name, value);
      if (name === 'class') {
        for (const token of value.split(/\s+/)) {
          classes.add(token.toLowerCase());
        }
      }
    }
    return { inputs, names, values, classes, tag: elDef?.element.name };
  }

  const { bindings, names, values, classes, templateTag } = getIvyAttributes(tNode.attrs || [], node);
  for (const attr of bindings) {
    // Angular input tables can inherit Object.prototype; only declared bindings count.
    const input = tNode.inputs && Object.prototype.hasOwnProperty.call(tNode.inputs, attr) && tNode.inputs[attr];
    const hostInput =
      tNode.hostDirectiveInputs &&
      Object.prototype.hasOwnProperty.call(tNode.hostDirectiveInputs, attr) &&
      tNode.hostDirectiveInputs[attr];
    if (input || hostInput) {
      inputs.push(attr);
    }
  }

  return { inputs, names, values, classes, tag: templateTag ?? tNode.value ?? tNode.tagName };
};

export const getBoundInputs = (node: MockedDebugNode): string[] => collectAttributes(node).inputs;

export const hasTemplateBinding = (node: MockedDebugNode, name: string, ...option: [] | [unknown]): boolean => {
  const { _tNode, elDef } = node.injector as AttributeInjector;
  const attrs = _tNode?.attrs;
  if (!attrs) {
    // View Engine lists fixed attributes as inputs, even when a binding overrides the initial text.
    const fixed = elDef?.element.attrs ?? [];
    if (fixed.some(([, key, text]) => key === name && text === option[0])) {
      return false;
    }
    return collectAttributesClassic(node).indexOf(name) !== -1;
  }

  let bindings = false;
  for (const attribute of attrs) {
    if (typeof attribute === 'number') {
      // Angular stores template binding names after AttributeMarker.Bindings (3).
      bindings = attribute === 3;
    } else if (bindings && attribute === name) {
      // Ivy lists event names alongside bound inputs. A listener alone leaves the original option intact.
      if (option.length > 0 && node.listeners.some(listener => listener.name === name)) {
        return getIvyAttributes(attrs, node).values.get(name) !== option[0];
      }
      return true;
    }
  }

  return false;
};

export default (node: MockedDebugNode): [string[], string[]] => {
  const attrs = collectAttributes(node);
  return [collectSelectors(node, attrs), attrs.inputs];
};
