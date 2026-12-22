import { ContentChild, ContentChildren, Query, ViewChild, ViewChildren, ViewContainerRef } from '@angular/core';

import { AnyType } from './core.types';

const map: any = {
  ContentChild,
  ContentChildren,
  ViewChild,
  ViewChildren,
};

const isInternalKey = (key: string): boolean => {
  return key.indexOf('__mock') === 0;
};

const cloneVcrQuery = (query: Query & { ngMetadataName?: string }) => ({
  ...query,
  // A selector can omit the read token or supply an empty provider group.
  // Angular takes the first value after flattening, so retain every candidate anchor.
  first: false,
  ngMetadataName: query.ngMetadataName,
  read: ViewContainerRef,
});

const generateFinalQueries = (queries: {
  [key: string]: Query;
}): [Array<[string, Query & { ngMetadataName?: string }]>, string[]] => {
  const final: Array<[string, Query & { ngMetadataName?: string }]> = [];
  const scanKeys: string[] = [];

  for (const key of Object.keys(queries)) {
    const query: Query & { ngMetadataName?: string; isSignal?: boolean } = queries[key];

    // istanbul ignore else @see tests-e2e/src/issue-8634
    if (!query.isSignal) {
      final.push([key, query]);
    }

    // istanbul ignore next @see tests-e2e/src/issue-8634
    if (!query.isViewQuery && !query.isSignal && !isInternalKey(key)) {
      scanKeys.push(key);
      final.push([`__ngMocksVcr_${key}`, cloneVcrQuery(query)]);
    }
  }

  return [final, scanKeys];
};

// Looks like an A9 bug, that queries from @Component are not processed.
// Also, we have to pass prototype, not the class.
// The same issue happens with outputs, but time to time
// (when I restart tests with refreshing browser manually).
// https://github.com/help-me-mom/ng-mocks/issues/109
export default (cls: AnyType<any>, queries?: { [key: string]: Query }): string[] => {
  // istanbul ignore if
  if (!queries) {
    return [];
  }
  const [final, keys] = generateFinalQueries(queries);

  for (const [key, query] of final) {
    // istanbul ignore else
    if (query.ngMetadataName) {
      const decorator = map[query.ngMetadataName];
      decorator(query.selector, query)(cls.prototype, key);
    }
  }

  return keys;
};
