import { TemplateRef, ViewContainerRef, ViewRef } from '@angular/core';

import { getGlobalState } from '../../common/ng-mocks-universe';

// Different queries can return different container wrappers for the same anchor.
const views = getGlobalState('render:views', () => new WeakMap<object, { template: object; view: ViewRef }>());

export const hideView = (container: ViewContainerRef, template?: TemplateRef<unknown>) => {
  const anchor = container.element.nativeElement;
  const current = views.get(anchor);
  if (current && (!template || current.template === template.elementRef.nativeElement)) {
    views.delete(anchor);
    current.view.destroy();
  }
};

export const renderView = <T>(container: ViewContainerRef, template: TemplateRef<T>, context: T) => {
  hideView(container);
  const view = container.createEmbeddedView(template, context);
  views.set(container.element.nativeElement, { template: template.elementRef.nativeElement, view });
  return view;
};
