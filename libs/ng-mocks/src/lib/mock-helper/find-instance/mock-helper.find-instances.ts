import { DebugNode } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import mockHelperCrawl from '../crawl/mock-helper.crawl';
import mockHelperFindAll from '../find/mock-helper.find-all';
import funcGetFromNode from '../func.get-from-node';
import funcGetLastFixture from '../func.get-last-fixture';
import funcParseFindArgs from '../func.parse-find-args';

import funcIsValidFindInstanceSelector from './func.is-valid-find-instance-selector';

export default <T>(...args: any[]): T[] => {
  const [el, sel, , scoped] = funcParseFindArgs(args, funcIsValidFindInstanceSelector);
  if (!funcIsValidFindInstanceSelector(sel)) {
    throw new Error('Only classes or tokens are accepted');
  }

  const declaration: Type<T> = getSourceOfMock(sel);
  const result: T[] = [];
  const scanned = new Set<any>();
  const traversed = new Set<DebugNode>();
  const fixture = funcGetLastFixture();
  if (fixture || scoped) {
    const elements = mockHelperFindAll(fixture, el, undefined);
    for (const element of elements) {
      if (traversed.has(element)) {
        continue;
      }
      mockHelperCrawl(
        element,
        (node, parent) => {
          // Parent fallback probes do not traverse the parent's subtree.
          traversed.add(node);
          if (!scanned.has(node)) {
            funcGetFromNode(result, node, declaration);
            scanned.add(node);
          }
          // A container without a matching registration would resolve a child's token on an ancestor.
          if (
            parent &&
            parent.nativeNode.nodeName === '#comment' &&
            !scanned.has(parent) &&
            (node.providerTokens.indexOf(declaration) === -1 || parent.providerTokens.indexOf(declaration) !== -1)
          ) {
            funcGetFromNode(result, parent, declaration);
            scanned.add(parent);
          }
        },
        true,
      );
    }
  } else {
    const testBed = getTestBed();
    const notFoundValue = {};
    const instance = testBed.inject
      ? testBed.inject(declaration, notFoundValue)
      : /* istanbul ignore next */ (testBed as typeof testBed & { get: typeof testBed.inject }).get(
          declaration,
          notFoundValue,
        );
    if (instance !== notFoundValue) {
      result.push(instance);
    }
  }

  return result;
};
