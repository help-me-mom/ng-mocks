import stripSelectorExclusions from './func.strip-selector-exclusions';

export const splitSelectors = (selector: string) => selector.split(/,(?![^[\]]*\])/);

export interface SelectorAttributes {
  names: Set<string>;
  values: Map<string, string>;
  classes: Set<string>;
  tag?: string;
}

// Angular escapes dollars in CSS attribute names, but bindings use the public name.
export const unescapeAttribute = (name: string) => name.replace(/\\\$/g, '$');

// Angular treats #name as an ID attribute. A fragment inside an attribute value stays literal.
export const expandSelectorIds = (selector: string): string =>
  selector.indexOf('#') === -1
    ? selector
    : selector.replace(/\[[^\]]*\]|#([-\w]+)/g, (part, id) => (id ? '[id="' + id + '"]' : part));

const matchesSelector = (part: string, attrs: SelectorAttributes, tagOnly = false): boolean => {
  let missing = false;
  const css = expandSelectorIds(part.trim()).replace(
    /\[([^=\]]+)(?:=([^\]]*))?\]/g,
    (_, attribute: string, raw?: string) => {
      const name = unescapeAttribute(attribute);
      const value = raw?.replace(/^['"]|['"]$/g, '');
      if (!attrs.names.has(name) || (value && attrs.values.get(name)?.toLowerCase() !== value.toLowerCase())) {
        missing = true;
      }
      return '';
    },
  );
  const [tag, ...classes] = css.split('.');
  if (tagOnly) {
    return !tag || tag === attrs.tag;
  }
  for (const name of classes) {
    if (!attrs.classes.has(name.toLowerCase())) {
      return false;
    }
  }
  return !missing && (!tag || tag === attrs.tag);
};

export default (selector: string, attrs: SelectorAttributes, mode?: 'anchor'): string[] => {
  const matches: string[] = [];
  for (const part of splitSelectors(selector)) {
    let excluded = false;
    const positive = stripSelectorExclusions(part, negative => {
      excluded ||= matchesSelector(negative, attrs);
    });
    if (!excluded && matchesSelector(positive, attrs, mode === 'anchor')) {
      matches.push(part);
    }
  }
  return matches;
};
