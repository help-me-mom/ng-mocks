import readNative from '../func.read-native';

import formatHandler from './format-handler';
import handleText from './handle-text';
import isHtmlElement from './is-html-element';
import isText from './is-text';

const isQuote = (char: string): boolean => char === '"' || char === "'";

const normalizeValue = (html = ''): string => {
  const source = html.replace(/\s+/g, ' ');
  let result = '';
  let inTag = false;
  let afterTag = false;
  let space = false;
  let previous = '';
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === ' ') {
      space = true;
      continue;
    }
    if (char === '<' && source.slice(index, index + 4) === '<!--') {
      const end = source.indexOf('-->', index + 4);
      if (end === -1) {
        break;
      }
      index = end + 2;
      continue;
    }
    // Only opening tags, closing tags and declarations can follow a gap between tags.
    const opensTag = char === '<' && /[a-z!/]/i.test(source.charAt(index + 1));
    if (space && !(afterTag && opensTag) && !(inTag && isQuote(previous) && char === '>')) {
      result += ' ';
    }
    afterTag = inTag && char === '>';
    space = false;
    previous = char;
    // Comment markers and tag boundaries inside an attribute are literal data.
    if (inTag && isQuote(char)) {
      const end = source.indexOf(char, index + 1);
      if (end === -1) {
        return result + source.slice(index);
      }
      result += source.slice(index, end + 1);
      index = end;
      continue;
    }
    if (opensTag || afterTag) {
      inTag = opensTag;
    }
    result += char;
  }
  return space ? result + ' ' : result;
};

const normalizeText = (text: string): string =>
  text
    .replace(new RegExp('&', 'mg'), '&amp;')
    .replace(new RegExp('"', 'mg'), '&quot;')
    .replace(new RegExp('<', 'mg'), '&lt;')
    .replace(new RegExp('>', 'mg'), '&gt;')
    .replace(new RegExp("'", 'mg'), '&#39;');

const handlePrimitives = (format: any, value: any, outer: boolean): string | undefined => {
  if (typeof value === 'string' || value === undefined) {
    const result = normalizeValue(value);

    return outer ? result : result.trim();
  }
  if (isHtmlElement(value)) {
    return format(readNative(value, outer ? 'outerHTML' : 'innerHTML'));
  }
  if (isText(value)) {
    return handlePrimitives(format, normalizeText(handleText(value)), outer);
  }

  return undefined;
};

export default (() => formatHandler(handlePrimitives))();
