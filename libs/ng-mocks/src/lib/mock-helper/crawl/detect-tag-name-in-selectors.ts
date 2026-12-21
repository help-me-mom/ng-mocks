const regExp = new RegExp('\\[.*?\\]', 'g');

export default (selectors: string[], query: string): boolean => {
  for (const selector of selectors) {
    const attributes = selector.replace(regExp, '').split(',');

    for (const attribute of attributes) {
      const name = attribute.trim();
      if (name === query || name.split(/[.#]/, 1)[0] === query) {
        return true;
      }
    }
  }

  return false;
};
