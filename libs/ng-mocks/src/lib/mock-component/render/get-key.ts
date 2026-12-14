// Angular emits property access for query fields. Escape punctuation and the escape marker itself.
export const encodeSelector = (selector: string): string => selector.replace(/\W/g, char => `$${char.codePointAt(0)}$`);

export default (
  contentChildSelector: string | [string, ...number[]],
): [string, string, string, undefined | number[]] => {
  if (typeof contentChildSelector === 'string') {
    const selector = encodeSelector(contentChildSelector);

    return ['key', `__mockTpl_key_${selector}`, selector, undefined];
  }

  const [key, ...indices] = contentChildSelector;

  return ['prop', key, key, indices.length > 0 ? indices : undefined];
};
