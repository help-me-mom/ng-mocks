import { getDebugNode, QueryList, TemplateRef, ViewContainerRef } from '@angular/core';

import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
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
const hasPublicProvider = (container: ViewContainerRef, token: unknown) => {
  const node = getDebugNode(container.element.nativeElement);
  const tokens = node && node.providerTokens;
  const ivy = getIvyDirectives(node);
  return tokens && tokens.indexOf(token, ivy && ivy.viewProviderCount(tokens.length)) !== -1;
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
      if (
        !query.read &&
        vcr.element &&
        query.selector.split(',').some((name: string) => hasPublicProvider(vcr, name.trim()))
      ) {
        continue;
      }
    }
    const value = unwrapQueryValue(raw);

    const scanValue = value instanceof QueryList ? value.toArray() : [value];
    // A provider can return a template declared elsewhere. Its container is at
    // the provider's position unless a read query skipped some of the matches.
    let ordered = vcr instanceof QueryList ? vcr.toArray() : [vcr];
    let containers: Map<unknown, ViewContainerRef> | undefined;
    if (
      vcr instanceof QueryList &&
      vcr.length !== scanValue.length &&
      scanValue.some(item => item instanceof TemplateRef)
    ) {
      const read = funcExtractForwardRef(getQuery(entryPoint, key).read);
      if (read === TemplateRef) {
        containers = getTemplateContainers(vcr);
      } else {
        ordered = ordered.filter(container => hasPublicProvider(container, read));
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
