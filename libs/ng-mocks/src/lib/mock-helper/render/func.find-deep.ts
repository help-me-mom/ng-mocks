import { getDebugNode, QueryList, TemplateRef, ViewContainerRef } from '@angular/core';

import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import funcIsMock from '../../common/func.is-mock';
import { MockConfig } from '../../common/mock';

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

const getValVcr = (entryPoint: MockConfig): Array<[any, ViewContainerRef]> => {
  const result: Array<[any, ViewContainerRef]> = [];

  for (const key of entryPoint.__ngMocksConfig.queryScanKeys || /* istanbul ignore next */ []) {
    const value = unwrapQueryValue((entryPoint as any)[key]);
    const vcr = unwrapQueryValue((entryPoint as any)[`__ngMocksVcr_${key}`]);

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
      const read = funcExtractForwardRef(coreReflectDirectiveResolve(entryPoint.constructor).queries![key].read);
      if (read === TemplateRef) {
        containers = getTemplateContainers(vcr);
      } else {
        // Match only the local provider tokens. Resolving each injector could create an ancestor's provider.
        ordered = ordered.filter(container => {
          const node = getDebugNode(container.element.nativeElement);
          // Ivy lists private view providers first. Content queries cannot read them.
          const { _tNode } = container.injector as { _tNode?: { providerIndexes: number } };
          const privateCount = _tNode && _tNode.providerIndexes >>> 20;

          return node && node.providerTokens.indexOf(read, privateCount) !== -1;
        });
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
  entryPoint: object,
  isExpectedTemplate: (tpl: TemplateRef<any>) => boolean,
  callback: (vcr: ViewContainerRef, tpl: TemplateRef<any>) => boolean,
): boolean => {
  if (!funcIsMock(entryPoint)) {
    throw new Error('Only instances of mock declarations are accepted');
  }

  // structural directive
  if (handleDirective(entryPoint, isExpectedTemplate, callback)) {
    return true;
  }

  for (const [localValue, localVcr] of getValVcr(entryPoint)) {
    if (funcIsMock(localValue) && findDeep(localValue, isExpectedTemplate, callback)) {
      return true;
    }
    if (isRightTemplate(localVcr, localValue, isExpectedTemplate) && callback(localVcr, localValue)) {
      return true;
    }
  }

  return false;
};

export default ((): typeof findDeep => findDeep)();
