import formatHandler from './format-handler';
import handleText from './handle-text';
import isHtmlElement from './is-html-element';
import isText from './is-text';

const normalizeValue = (html: string | undefined): string => (html ? html.replace(new RegExp('\\s+', 'mg'), ' ') : '');

const handlePrimitives = (format: any, value: any, outer: boolean, inContainer: boolean): string | undefined => {
  if (typeof value === 'string' || value === undefined) {
    const result = normalizeValue(value);

    return outer ? result : result.trim();
  }
  if (isHtmlElement(value)) {
    return format(value.textContent ?? '', inContainer);
  }
  if (isText(value)) {
    return format(handleText(value), outer);
  }

  return undefined;
};

export default (() => formatHandler(handlePrimitives))();
