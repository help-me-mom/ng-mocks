import { getTestBed } from '@angular/core/testing';

import { Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import { isNgInjectionToken } from '../../common/func.is-ng-injection-token';
import mockHelperCrawl from '../crawl/mock-helper.crawl';
import mockHelperFind from '../find/mock-helper.find';
import funcGetFromNode from '../func.get-from-node';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgs from '../func.parse-find-args';
import funcParseFindArgsName from '../func.parse-find-args-name';

import funcIsValidFindInstanceSelector from './func.is-valid-find-instance-selector';

const defaultNotFoundValue = {}; // simulating Symbol

export default <T>(...args: any[]): T => {
  const [el, sel, notFoundValue] = funcParseFindArgs(
    args,
    // An injection token cannot select a node. Its fallback can itself be callable.
    value =>
      typeof value === 'string'
        ? !funcIsValidFindInstanceSelector(args[0])
        : !isNgInjectionToken(args[0]) && funcIsValidFindInstanceSelector(value),
    defaultNotFoundValue,
  );
  if (!funcIsValidFindInstanceSelector(sel)) {
    throw new Error('Only classes or tokens are accepted');
  }

  const declaration: Type<T> = getSourceOfMock(sel);
  const result: T[] = [];
  const fixture = funcGetLastFixture();
  if (fixture) {
    mockHelperCrawl(
      mockHelperFind(fixture, el, undefined),
      (node, parent) => {
        funcGetFromNode(result, node, declaration, 'first');
        if (result.length === 0 && parent && parent.nativeNode.nodeName === '#comment') {
          funcGetFromNode(result, parent, declaration, 'first');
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
