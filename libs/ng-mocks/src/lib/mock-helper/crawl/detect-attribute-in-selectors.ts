import { expandSelectorIds, unescapeAttribute } from '../../common/func.matching-selectors';

export default (selectors: string[], query: string): boolean => {
  for (const selector of selectors) {
    const attributes = expandSelectorIds(selector).match(/\[([^=\]]+)/g);
    if (!attributes) {
      continue;
    }

    for (const attribute of attributes) {
      if (unescapeAttribute(attribute) === `[${query}`) {
        return true;
      }
    }
  }

  return false;
};
