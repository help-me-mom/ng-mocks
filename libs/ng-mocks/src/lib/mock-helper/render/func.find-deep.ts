import { getDebugNode, QueryList, TemplateRef, ViewContainerRef } from '@angular/core';

import { flatten } from '../../common/core.helpers';
import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import getViewEngineProvider, { getElementDefinition } from '../../common/func.get-view-engine-provider';
import funcIsMock from '../../common/func.is-mock';
import { MockConfig } from '../../common/mock';
import { isTemplateRefQuery } from '../../mock-component/render/generate-template';
import { getIvyDirectives } from '../func.parse-provider-tokens-directives';

const unwrapQueryValue = (value: any): any => {
  if (typeof value !== 'function') {
    return value;
  }

  try {
    return value();
  } catch {
    return value;
  }
};

// A query that reads TemplateRef skips plain elements. Match its containers
// by anchor so an earlier match on a plain element cannot shift the result.
export const getTemplateContainers = (query: QueryList<ViewContainerRef>): Map<unknown, ViewContainerRef> => {
  const containers = new Map<unknown, ViewContainerRef>();
  for (const container of query) {
    containers.set(container.element.nativeElement, container);
  }

  return containers;
};

// Resolving the injector could create an ancestor's provider. Ivy lists private
// view providers first, which content queries cannot read.
const countProviderValues = (container: ViewContainerRef, token: unknown) => {
  const node = getDebugNode(container.element.nativeElement);
  if (!node) {
    return undefined;
  }
  const tokens = node.providerTokens;
  const ivy = getIvyDirectives(node);
  const index = tokens.indexOf(token, ivy?.viewProviderCount(tokens.length));
  if (index === -1) {
    return undefined;
  }
  // QueryList flattens the resolved provider array into separate matches.
  let value: unknown;
  if (ivy) {
    value = ivy.instance(ivy.node.directiveEnd - tokens.length + index);
  } else {
    // View Engine stores the provider instance at its definition's index in the view.
    const injector = node.injector;
    const definition = getElementDefinition(injector);
    const entry = definition && getViewEngineProvider(definition, token, false);
    const { view } = injector as { view?: { nodes: Array<{ instance: unknown } | undefined> } };
    const provider = entry && view && view.nodes[entry.nodeIndex];
    value = provider?.instance;
  }
  return Array.isArray(value) ? flatten(value).length : 1;
};

// A string selector adds one container per matching local reference or provider.
// Only the provider matches expand into a different number of values.
const getStringContainers = (ordered: ViewContainerRef[], selector: string) => {
  const containers: ViewContainerRef[] = [];
  const names = selector.split(',');
  let index = 0;
  while (index < ordered.length) {
    const container = ordered[index];
    let count = 0;
    while (index < ordered.length && ordered[index].element.nativeElement === container.element.nativeElement) {
      count += 1;
      index += 1;
    }
    for (const name of names) {
      count += (countProviderValues(container, name.trim()) ?? 1) - 1;
    }
    for (let match = 0; match < count; match += 1) {
      containers.push(container);
    }
  }
  return containers;
};

const getProviderContainers = (query: QueryList<ViewContainerRef>, token: unknown) => {
  const containers: ViewContainerRef[] = [];
  for (const container of query) {
    const count = countProviderValues(container, token) ?? 0;
    for (let index = 0; index < count; index += 1) {
      containers.push(container);
    }
  }
  return containers;
};

const getQuery = (entryPoint: MockConfig, key: string) =>
  coreReflectDirectiveResolve(entryPoint.__ngMocksCtor.mockOf).queries![key];

const getValVcr = (entryPoint: MockConfig): Array<[any, ViewContainerRef]> => {
  const result: Array<[any, ViewContainerRef]> = [];

  for (const key of entryPoint.__ngMocksConfig.queryScanKeys || /* istanbul ignore next */ []) {
    const raw = (entryPoint as any)[key];
    const vcr = unwrapQueryValue((entryPoint as any)[`__ngMocksVcr_${key}`]);
    if (typeof raw === 'function') {
      // String selectors can match a local reference or a provider callback.
      const query = getQuery(entryPoint, key);
      if (!vcr || !isTemplateRefQuery(query)) {
        continue;
      }
      if (!query.read && typeof query.selector === 'string' && hasStringProvider(vcr, query.selector)) {
        continue;
      }
    }
    const value = unwrapQueryValue(raw);

    const scanValue = value instanceof QueryList ? value.toArray() : [value];
    // A provider can return a template declared elsewhere. A read query can skip
    // one marker and return multiple values at another, even when the totals match.
    let ordered = vcr instanceof QueryList ? vcr.toArray() : [vcr];
    let containers: Map<unknown, ViewContainerRef> | undefined;
    if (vcr instanceof QueryList && scanValue.some(item => item instanceof TemplateRef)) {
      const query = getQuery(entryPoint, key);
      const read = funcExtractForwardRef(query.read);
      if (read === TemplateRef) {
        containers = getTemplateContainers(vcr);
      } else if (!read && typeof query.selector === 'string') {
        ordered = getStringContainers(ordered, query.selector);
      } else if (read || !isTemplateRefQuery(query)) {
        ordered = getProviderContainers(vcr, read || funcExtractForwardRef(query.selector));
      }
    }
    for (let index = 0; index < scanValue.length; index += 1) {
      const item = scanValue[index];
      result.push([
        item,
        item instanceof TemplateRef && containers ? containers.get(item.elementRef.nativeElement) : ordered[index],
      ]);
    }
  }

  return result;
};

const hasStringProvider = (vcr: ViewContainerRef | QueryList<ViewContainerRef>, selector: string) => {
  const names = selector.split(',');
  for (const container of vcr instanceof QueryList ? vcr : [vcr]) {
    for (const name of names) {
      if (countProviderValues(container, name.trim()) !== undefined) {
        return true;
      }
    }
  }
  return false;
};

const handleDirective = (
  entryPoint: {
    __template?: TemplateRef<any>;
    __vcr?: ViewContainerRef;
  },
  isExpectedTemplate: (tpl: TemplateRef<any>) => boolean,
  callback: (vcr: ViewContainerRef, tpl: TemplateRef<any>) => boolean,
): boolean => {
  return (
    !!entryPoint.__template &&
    !!entryPoint.__vcr &&
    isExpectedTemplate(entryPoint.__template) &&
    callback(entryPoint.__vcr, entryPoint.__template)
  );
};

const isRightTemplate = (
  localVcr: ViewContainerRef | undefined,
  localValue: any,
  isExpectedTemplate: (tpl: TemplateRef<any>) => boolean,
): boolean => {
  return !!localVcr && localValue instanceof TemplateRef && isExpectedTemplate(localValue);
};

const findDeep = (
  entryPoint: unknown,
  isExpectedTemplate: (tpl: TemplateRef<any>) => boolean,
  callback: (vcr: ViewContainerRef, tpl: TemplateRef<any>) => boolean,
  visited = new Set<object>(),
): boolean => {
  if (!funcIsMock(entryPoint) || !entryPoint.__ngMocksConfig) {
    // A provider query may return a mocked service with no template to visit.
    if (visited.size > 0) {
      return false;
    }
    throw new Error('Only instances of mock declarations are accepted');
  }

  // A content provider can point back to a mock higher in the same query path.
  if (visited.has(entryPoint)) {
    return false;
  }
  visited.add(entryPoint);

  // structural directive
  if (handleDirective(entryPoint, isExpectedTemplate, callback)) {
    return true;
  }

  for (const [localValue, localVcr] of getValVcr(entryPoint)) {
    if (findDeep(localValue, isExpectedTemplate, callback, visited)) {
      return true;
    }
    if (isRightTemplate(localVcr, localValue, isExpectedTemplate) && callback(localVcr, localValue)) {
      return true;
    }
  }

  return false;
};

export default ((): typeof findDeep => findDeep)();
