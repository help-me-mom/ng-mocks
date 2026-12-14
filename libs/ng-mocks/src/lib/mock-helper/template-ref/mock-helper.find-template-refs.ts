import { TemplateRef } from '@angular/core';

import funcIsValidRevealSelector from '../crawl/func.is-valid-reveal-selector';
import nestedCheck from '../crawl/nested-check';
import mockHelperFind from '../find/mock-helper.find';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgs from '../func.parse-find-args';

import detectCrawler from './detect-crawler';
import detectTemplateRef from './detect-template-ref';

export default (...args: any[]): Array<TemplateRef<any>> => {
  const [el, sel] = funcParseFindArgs(args, funcIsValidRevealSelector);

  const result: Array<TemplateRef<any>> = [];
  const detector = detectCrawler(sel);
  nestedCheck(mockHelperFind(funcGetLastFixture(), el, undefined), undefined, detectTemplateRef(result, detector));

  return result;
};
