import { ElementRef, EmbeddedViewRef, QueryList, TemplateRef, ViewContainerRef } from '@angular/core';

import coreInjector from '../../common/core.injector';

import { getTemplateContainers } from './func.find-deep';

type FallbackView = {
  host?: Node;
  template: TemplateRef<any>;
  view: EmbeddedViewRef<any>;
};

export type FallbackInstance = {
  __ngMocksConfig?: {
    queryScanKeys?: any;
  };
  __ngMocksCtor?: {
    mockOf?: {
      ɵcmp?: any;
    };
  };
  __ngMocksInjector: any;
  __ngMocksTemplates?: QueryList<ViewContainerRef>;
  __ngMocksRenderFallbackViews?: FallbackView[];
};

// Moving a component also moves views from its host container as siblings.
// Put only the external view back inside the host after Angular checks it.
export function checkFallbackView(this: FallbackInstance): void {
  const fallback = this.__ngMocksRenderFallbackViews?.[0];
  if (!fallback?.host) {
    return;
  }
  const { host, view } = fallback;
  const nodes = view.rootNodes || [];
  if (nodes.some(node => node.parentNode !== host)) {
    for (const node of nodes) {
      // Keep appendChild to support old node stubs in compatibility tests.
      // eslint-disable-next-line unicorn/prefer-dom-node-append
      host.appendChild(node);
    }
  }
}

const detachView = (view: EmbeddedViewRef<any>): void => {
  for (const node of view.rootNodes || []) {
    if (node?.parentNode) {
      // Compatibility with non-DOM test stubs where remove() might not exist.
      // eslint-disable-next-line unicorn/prefer-dom-node-remove
      node.parentNode.removeChild(node);
    }
  }
  view.destroy();
};

const clearFallbackViews = (instance: FallbackInstance, template?: TemplateRef<any>): boolean => {
  const fallbackViews = instance.__ngMocksRenderFallbackViews || [];
  let hasChanges = false;

  for (let index = fallbackViews.length - 1; index >= 0; index -= 1) {
    const fallbackView = fallbackViews[index];
    if (template && fallbackView.template.elementRef.nativeElement !== template.elementRef.nativeElement) {
      continue;
    }

    detachView(fallbackView.view);
    fallbackViews.splice(index, 1);
    hasChanges = true;
  }

  return hasChanges;
};

const getHost = (instance: FallbackInstance): any => {
  const injector = instance.__ngMocksInjector;
  const elementRef = coreInjector(ElementRef, injector);

  return elementRef?.nativeElement;
};

const canUseFallback = (instance: FallbackInstance): boolean => {
  const source = instance.__ngMocksCtor?.mockOf;
  // Reading the source getter can compile a still-pending external template.
  if (!source || !('ɵcmp' in source)) {
    return false;
  }

  const queryScanKeys = instance.__ngMocksConfig?.queryScanKeys;
  // Keep legacy behavior when ng-mocks knows query paths.
  if (!Array.isArray(queryScanKeys) || queryScanKeys.length > 0) {
    return false;
  }

  return true;
};

export const fallbackRender = (
  instance: FallbackInstance,
  template: TemplateRef<any>,
  context: Record<keyof any, any>,
): boolean => {
  if (!canUseFallback(instance)) {
    return false;
  }

  const host = getHost(instance);
  if (!host) {
    return false;
  }

  // Angular 20 signal queries in some libraries (for example ng-select) do not expose
  // metadata in a shape that ng-mocks can scan via queryScanKeys. In that narrow case
  // we render directly into the component host as a best-effort fallback.
  clearFallbackViews(instance);

  const projected =
    instance.__ngMocksTemplates &&
    getTemplateContainers(instance.__ngMocksTemplates).get(template.elementRef.nativeElement);
  // Keep the view attached for change detection and destruction.
  const container: ViewContainerRef | undefined =
    projected || coreInjector(ViewContainerRef, instance.__ngMocksInjector);
  const view = container?.createEmbeddedView
    ? container.createEmbeddedView(template, context)
    : template.createEmbeddedView(context);
  view.detectChanges();

  instance.__ngMocksRenderFallbackViews = [{ host: projected ? undefined : host, template, view }];
  checkFallbackView.call(instance);

  return true;
};

export const fallbackHide = (instance: FallbackInstance, template?: TemplateRef<any>): boolean => {
  if (!canUseFallback(instance)) {
    return false;
  }

  return clearFallbackViews(instance, template);
};
