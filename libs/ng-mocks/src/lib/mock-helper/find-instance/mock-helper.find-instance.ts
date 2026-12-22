import { getTestBed } from '@angular/core/testing';

import { Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import mockHelperCrawl from '../crawl/mock-helper.crawl';
import mockHelperFind from '../find/mock-helper.find';
import funcGetFromNode, { createViewSearch, isContainerProvider } from '../func.get-from-node';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgs from '../func.parse-find-args';
import funcParseFindArgsName from '../func.parse-find-args-name';

import funcIsValidFindInstanceSelector from './func.is-valid-find-instance-selector';

const defaultNotFoundValue = {}; // simulating Symbol

export default <T>(...args: any[]): T => {
  const [el, sel, fallback, scoped] = funcParseFindArgs(
    args,
    // Classes and tokens cannot scope a search. A string can also be a CSS selector.
    value =>
      funcIsValidFindInstanceSelector(value) &&
      (!funcIsValidFindInstanceSelector(args[0]) || (typeof args[0] === 'string' && typeof value !== 'string')),
    defaultNotFoundValue,
  );
  if (!funcIsValidFindInstanceSelector(sel)) {
    throw new Error('Only classes or tokens are accepted');
  }

  const declaration: Type<T> = getSourceOfMock(sel);
  let notFoundValue = fallback;
  const result: T[] = [];
  const fixture = funcGetLastFixture();
  if (fixture || scoped) {
    const views = createViewSearch<T>();
    mockHelperCrawl(
      mockHelperFind(fixture, el, undefined),
      (node, parent) => {
        funcGetFromNode(result, node, declaration, 'first', { parent, views });
        // A module-level undefined is a fallback. A child can still supply
        // a concrete value, for example a form control's NG_VALUE_ACCESSOR.
        if (result.length > 0 && result[0] === undefined && node.providerTokens.indexOf(declaration) === -1) {
          notFoundValue = result.pop();
        }
        if (result.length === 0 && isContainerProvider(node, parent, declaration)) {
          funcGetFromNode(result, parent, declaration, 'first', { views });
        }

        return result.length > 0;
      },
      true,
    );
  } else {
    const testBed = getTestBed();
    const instance = testBed.inject
      ? testBed.inject(declaration, defaultNotFoundValue)
      : /* istanbul ignore next */ (testBed as typeof testBed & { get: typeof testBed.inject }).get(
          declaration,
          defaultNotFoundValue,
        );
    if (instance !== defaultNotFoundValue) {
      result.push(instance);
    }
  }

  if (result.length > 0) {
    return result[0];
  }
  if (notFoundValue !== defaultNotFoundValue) {
    return notFoundValue;
  }
  throw new Error(`Cannot find an instance via ngMocks.findInstance(${funcParseFindArgsName(sel)})`);
};
