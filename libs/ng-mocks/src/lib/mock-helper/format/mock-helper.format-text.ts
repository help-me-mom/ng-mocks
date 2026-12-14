import readNative from '../func.read-native';

import formatHandler from './format-handler';
import handleText from './handle-text';
import isHtmlElement from './is-html-element';
import isText from './is-text';
import { FORMAT_SET, FORMAT_SINGLE } from './types';

const normalizeValue = (html: string | undefined): string => (html ? html.replace(new RegExp('\\s+', 'mg'), ' ') : '');

const handlePrimitives = (format: any, value: any, outer: boolean, inContainer: boolean): string | undefined => {
  if (typeof value === 'string' || value === undefined) {
    const result = normalizeValue(value);

    return outer ? result : result.trim();
  }
  if (isHtmlElement(value)) {
    return format(readNative(value, 'textContent') ?? '', inContainer);
  }
  if (isText(value)) {
    return format(handleText(value), outer);
  }

  return undefined;
};

const format = formatHandler(handlePrimitives);

// Only caller-supplied strings contain HTML. DOM text and joined container content are already decoded.
const extractText = (value: FORMAT_SINGLE): FORMAT_SINGLE => {
  if (typeof value === 'string' && /[<&]/.test(value) && typeof document !== 'undefined') {
    const { body } = document.implementation.createHTMLDocument('');
    body.innerHTML = value;
    return body.textContent || '';
  }
  return value;
};

export default (value: FORMAT_SINGLE | FORMAT_SET, outer?: boolean) =>
  format(Array.isArray(value) ? value.map(extractText) : extractText(value), outer);
