import { DebugNode } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import nestedCheck from '../crawl/nested-check';
import { ChildGroups } from '../crawl/nested-check-children';
import { ParentLookups } from '../crawl/nested-check-parent';
import mockHelperFindAll from '../find/mock-helper.find-all';
import funcGetFromNode, { createViewSearch, isContainerProvider } from '../func.get-from-node';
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
    const groups: ChildGroups = new Map();
    const views = createViewSearch<T>();
    const instances = new Set<unknown>();
    const rootParents: ParentLookups | undefined = elements.length > 1 ? new Map() : undefined;
    for (const element of elements) {
      if (traversed.has(element)) {
        continue;
      }
      nestedCheck(
        element,
        undefined,
        (node, parent) => {
          // Parent fallback probes do not traverse the parent's subtree.
          traversed.add(node);
          if (!scanned.has(node)) {
            funcGetFromNode(result, node, declaration, 'all', { instances, parent, views });
            scanned.add(node);
          }
          if (isContainerProvider(node, parent, declaration) && !scanned.has(parent)) {
            funcGetFromNode(result, parent, declaration, 'all', { instances, rootParents, views });
            scanned.add(parent);
          }
        },
        true,
        groups,
        rootParents,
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
