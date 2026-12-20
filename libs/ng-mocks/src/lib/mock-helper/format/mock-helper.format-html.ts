import readNative from '../func.read-native';

import formatHandler from './format-handler';
import handleText from './handle-text';
import isHtmlElement from './is-html-element';
import isText from './is-text';

const rawText = /^(textarea|title|script|style|iframe)$/i;

// SVG title and style contain nodes. A foreignObject can contain HTML again.
const tagContext = (source: string, index: number, end: number, svg: boolean[]) => {
  const closing = source[index + 1] === '/';
  const start = index + (closing ? 2 : 1);
  const name = source
    .slice(start, start + 14)
    .split(/[\s/>]/, 1)[0]
    .toLowerCase();
  if (name === 'svg' || name === 'foreignobject') {
    if (closing) {
      svg.pop();
    } else if (source[end - 1] !== '/') {
      svg.push(name === 'svg');
    }
  }
  return !closing && !svg[svg.length - 1] && rawText.test(name) ? name : '';
};

const rawTextEnd = (source: string, start: number, tag: string) => {
  const end = new RegExp('</' + tag + '(?=[\\s/>])', 'ig');
  end.lastIndex = start;
  return end.exec(source)?.index ?? source.length;
};

const isQuote = (char: string): boolean => char === '"' || char === "'";

const normalizeSpace = (html: string) => html.replace(/\s+/g, ' ');

const normalizeValue = (html = '', inSvg = false): string => {
  const source = normalizeSpace(html);
  const svg = [inSvg];
  let result = '';
  let inTag = false;
  let tagStart = 0;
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
    result += char;
    if (opensTag) {
      inTag = true;
      tagStart = index;
    } else if (afterTag) {
      inTag = false;
      const literal = tagContext(source, tagStart, index, svg);
      // These elements contain text even when the value looks like tags or comments.
      if (literal) {
        const end = rawTextEnd(source, index + 1, literal);
        result += source.slice(index + 1, end);
        index = end - 1;
      }
    }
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
    const html = readNative(value, outer ? 'outerHTML' : 'innerHTML');
    const tag = readNative(value, 'tagName');
    const svg = value.namespaceURI === 'http://www.w3.org/2000/svg';
    if (svg) {
      return normalizeValue(html, outer || tag !== 'foreignObject').trim();
    }
    return !outer && rawText.test(tag) ? normalizeSpace(html).trim() : format(html);
  }
  if (isText(value)) {
    return handlePrimitives(format, normalizeText(handleText(value)), outer);
  }

  return undefined;
};

export default (() => formatHandler(handlePrimitives))();
