import { DebugElement, Predicate } from '@angular/core';
import { By } from '@angular/platform-browser';

import { AnyType } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import { matchDeclaration } from '../crawl/crawl-by-declaration';
import { callNative, isForm } from '../func.read-native';

const byCss = (selector: string): Predicate<DebugElement> => {
  const match = By.css(selector);
  return el => {
    const element = el.nativeElement;
    // Angular calls matches on the element, where a form field can hide it.
    if (isForm(element) && element.matches) {
      return callNative(element, 'matches', selector);
    }

    return match(el);
  };
};

export default (selector: string | AnyType<any> | [string] | [string, string | number]): Predicate<DebugElement> => {
  if (!Array.isArray(selector)) {
    if (typeof selector === 'string') {
      return byCss(selector);
    }
    const source = getSourceOfMock(selector);
    return matchDeclaration(source) ?? By.directive(source);
  }
  const [name, value] = selector;
  // Some valid HTML attribute names are not CSS identifiers.
  if (!/^[a-z_][\w-]*$/i.test(name)) {
    return selector.length === 1
      ? el => callNative(el.nativeElement, 'hasAttribute', name)
      : el => callNative(el.nativeElement, 'getAttribute', name) === String(value);
  }
  if (selector.length === 1) {
    return byCss(`[${name}]`);
  }
  // Tuple values are literals inside a quoted CSS string.
  const escaped = String(value).replace(/["\\\n\r\f]/g, char => `\\${char.codePointAt(0)!.toString(16)} `);
  return byCss(`[${name}="${escaped}"]`);
};
