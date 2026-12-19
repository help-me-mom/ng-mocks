import { Query, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';

import { encodeSelector } from './get-key';

const vcrArgs: any = { read: ViewContainerRef, static: false };
const trArgs: any = { read: TemplateRef, static: false };

const viewChildTemplate = (
  queries: Record<string, Query>,
  type: 'key' | 'prop',
  selector: string,
  name = selector,
): string => {
  const key = `${type}_${selector}`;
  queries[`__vcrIf_${key}`] = new ViewChild(`ngIf_${key}`, vcrArgs);
  queries[`__trIf_${key}`] = new ViewChild(`ngIf_${key}`, trArgs);
  queries[`__mockView_${key}`] = new ViewChild(key, vcrArgs);

  // Keep the public label separate from the identifiers in the compiled template.
  const label = name.replace(/[&"<>{}]/g, '_');
  const content = `<div data-${type}="${label}"><ng-template #${key}></ng-template></div>`;

  return `<ng-template #ngIf_${key}>${content}</ng-template>`;
};

export const isTemplateRefQuery = (query: Query): boolean => {
  if (query.isViewQuery) {
    return false; // ignoring all internal @ViewChild
  }
  if (query.read && query.read !== TemplateRef) {
    return false; // ignoring read of instances
  }
  if (typeof query.selector !== 'string' && query.selector !== TemplateRef && !query.read) {
    return false; // ignoring class selectors if they do not read TemplateRef
  }

  return true;
};

export default (queries?: Record<keyof any, any>): string => {
  const parts = ['<ng-content></ng-content>'];
  // istanbul ignore if
  if (!queries) {
    return parts.join('');
  }

  const selectors = new Set<string>();
  for (const key of Object.keys(queries)) {
    const query: Query & { isSignal?: boolean } = queries[key];
    if (key.indexOf('__mock') === 0) {
      continue;
    }
    if (!isTemplateRefQuery(query)) {
      continue;
    }
    // istanbul ignore if @see tests-e2e/src/issue-8634
    if (query.isSignal) {
      continue;
    }
    if (typeof query.selector === 'string') {
      const selector = encodeSelector(query.selector);
      queries[`__mockTpl_key_${selector}`] = query;
      // ContentChild and ContentChildren can share a selector. View Engine requires unique references.
      if (!selectors.has(selector)) {
        selectors.add(selector);
        parts.push(viewChildTemplate(queries, 'key', selector, query.selector));
      }
    }
    parts.push(viewChildTemplate(queries, 'prop', key));
  }

  return parts.join('');
};
