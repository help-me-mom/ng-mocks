import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ContentChildren,
  EmbeddedViewRef,
  Injector,
  Optional,
  QueryList,
  Self,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

import coreDefineProperty from '../common/core.define-property';
import coreForm from '../common/core.form';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { Type } from '../common/core.types';
import funcIsMock from '../common/func.is-mock';
import { MockConfig } from '../common/mock';
import { LegacyControlValueAccessor } from '../common/mock-control-value-accessor';
import decorateDeclaration from '../mock/decorate-declaration';
import getMock from '../mock/get-mock';
import { IMockBuilderConfigComponent } from '../mock-builder/types';
import { checkFallbackView } from '../mock-helper/render/func.render-fallback';

import generateTemplate from './render/generate-template';
import getKey from './render/get-key';
import { MockedComponent } from './types';

const mixRenderPrepareVcr = (
  instance: MockConfig & Record<keyof any, any>,
  type: string,
  selector: string,
  cdr: ChangeDetectorRef,
): ViewContainerRef | undefined => {
  const vcrNgIf: ViewContainerRef = instance[`__vcrIf_${type}_${selector}`];
  const trNgIf: TemplateRef<never> = instance[`__trIf_${type}_${selector}`];

  if (vcrNgIf && trNgIf && !instance[`ngMocksRender_${type}_${selector}`]) {
    instance[`ngMocksRender_${type}_${selector}`] = vcrNgIf.createEmbeddedView(trNgIf, {});
    cdr.detectChanges();
  }

  return instance[`__mockView_${type}_${selector}`];
};

const mixRenderReorderViews = (
  viewContainer: ViewContainerRef,
  views: Array<EmbeddedViewRef<any>>,
  index: number,
): void => {
  for (const view of views.splice(index + 1)) {
    view.destroy();
  }

  let viewIndex = 0;
  for (const view of views) {
    if (!view) {
      continue;
    }
    viewContainer.move(view, viewIndex);
    viewIndex += 1;
  }
};

const mixRenderApplyContext = (view: EmbeddedViewRef<any>, context: Record<keyof any, any>): void => {
  for (const contextKey of Object.keys(view.context)) {
    view.context[contextKey] = undefined;
  }
  for (const contextKey of Object.keys(context)) {
    view.context[contextKey] = (context as any)[contextKey];
  }
  view.markForCheck();
};

const mixRenderHandleViews = (
  vcr: ViewContainerRef,
  cdr: ChangeDetectorRef,
  templates: any[],
  views: Array<EmbeddedViewRef<any>>,
  indices: undefined | number[],
  context: Record<keyof any, any>,
): number => {
  let index = -1;

  for (const templateRef of templates) {
    index += 1;
    views[index] = views[index] || undefined;
    if ((indices && indices.indexOf(index) === -1) || !templateRef) {
      continue;
    }
    if (!(templateRef instanceof TemplateRef)) {
      throw new Error(`Cannot find TemplateRef`);
    }
    if (!views[index]) {
      views[index] = vcr.createEmbeddedView(templateRef, {});
    }
    mixRenderApplyContext(views[index], context);
  }
  cdr.detectChanges();

  return index;
};

const mixRender = (instance: MockConfig & Record<keyof any, any>, cdr: ChangeDetectorRef | null): void => {
  // Providing a method to render any @ContentChild based on its selector.
  coreDefineProperty(
    instance,
    '__render',
    (contentChildSelector: string | [string, ...number[]], $implicit?: any, variables?: Record<keyof any, any>) => {
      // A mock injected by a module has no view.
      if (!cdr) {
        return;
      }
      const [type, key, selector, indices] = getKey(contentChildSelector);

      const vcr = mixRenderPrepareVcr(instance, type, selector, cdr);
      if (!vcr) {
        return;
      }

      const property: any = instance[key];
      const templates = property instanceof QueryList ? property.toArray() : [property];

      const views = instance[`ngMocksRender_${type}_${selector}_views`] || [];
      const index = mixRenderHandleViews(vcr, cdr, templates, views, indices, { ...variables, $implicit });

      mixRenderReorderViews(vcr, views, index);
      instance[`ngMocksRender_${type}_${selector}_views`] = views;
      cdr.detectChanges();
    },
  );
};

const mixHideHandler = (
  instance: MockConfig & Record<keyof any, any>,
  type: string,
  selector: string,
  indices: undefined | number[],
) => {
  const views = instance[`ngMocksRender_${type}_${selector}_views`];
  let index = -1;
  for (const view of views) {
    index += 1;
    if ((indices && indices.indexOf(index) === -1) || !view) {
      continue;
    }
    view.destroy();
    views[index] = undefined;
  }
};

const mixHide = (instance: MockConfig & Record<keyof any, any>, changeDetector: ChangeDetectorRef | null): void => {
  // Providing method to hide any @ContentChild based on its selector.
  coreDefineProperty(instance, '__hide', (contentChildSelector: string | [string, ...number[]]) => {
    const [type, , selector, indices] = getKey(contentChildSelector);

    if (!changeDetector || !instance[`ngMocksRender_${type}_${selector}`]) {
      return;
    }
    mixHideHandler(instance, type, selector, indices);

    if (!indices) {
      (instance[`ngMocksRender_${type}_${selector}`] as EmbeddedViewRef<never>).destroy();
      instance[`ngMocksRender_${type}_${selector}`] = undefined;
    }
    changeDetector.detectChanges();
  });
};

class ComponentMockBase extends LegacyControlValueAccessor implements AfterViewInit {
  // istanbul ignore next
  public constructor(
    injector: Injector,
    ngControl: any, // NgControl
    changeDetector: ChangeDetectorRef | null,
  ) {
    super(injector, ngControl);
    if (funcIsMock(this)) {
      mixRender(this, changeDetector);
      mixHide(this, changeDetector);
    }
  }

  public ngAfterViewInit(): void {
    const config = this.__ngMocksConfig.config as IMockBuilderConfigComponent | undefined;
    if (!(this as any).__rendered && config && config.render) {
      for (const block of Object.keys(config.render)) {
        const render = config.render[block];
        if (render) {
          const { $implicit, variables } = render === true ? {} : render;
          (this as any).__render(block, $implicit, variables);
        }
      }
      (this as any).__rendered = true;
    }
  }
}

coreDefineProperty(ComponentMockBase, 'parameters', [
  [Injector],
  [coreForm.NgControl || /* istanbul ignore next */ (() => undefined), new Optional(), new Self()],
  [ChangeDetectorRef, new Optional()],
]);

const decorateClass = (component: Type<any>, mock: Type<any>): void => {
  const meta = coreReflectDirectiveResolve(component);
  const options = decorateDeclaration(component, mock, meta, {
    template: generateTemplate(meta.queries),
  });
  if ('ɵcmp' in component && mock.prototype.__ngMocksConfig.queryScanKeys.length === 0) {
    // Fallback views belong to the projected template, inside the movable host.
    ContentChildren(TemplateRef, { descendants: true, read: ViewContainerRef })(mock.prototype, '__ngMocksTemplates');
    coreDefineProperty(mock.prototype, 'ngAfterViewChecked', checkFallbackView);
  }
  Component(options)(mock);
};

/**
 * MockComponents creates an array of mock component classes out of components passed as parameters.
 *
 * @see https://ng-mocks.sudo.eu/api/MockComponent
 *
 * ```ts
 * TestBed.configureTestingModule({
 *   declarations: MockComponents(
 *     Dep1Component,
 *     Dep2Component,
 *   ),
 * });
 * ```
 */
export function MockComponents(...components: Array<Type<any>>): Array<Type<MockedComponent<any>>> {
  return components.map(MockComponent);
}

/**
 * MockComponent creates a mock component class out of an arbitrary component.
 *
 * @see https://ng-mocks.sudo.eu/api/MockComponent
 *
 * ```ts
 * TestBed.configureTestingModule({
 *   declarations: [
 *     MockComponent(Dep1Component),
 *     MockComponent(Dep2Component),
 *   ],
 * });
 * ```
 */
export function MockComponent<TComponent>(component: Type<TComponent>): Type<MockedComponent<TComponent>> {
  return getMock(component, 'c', 'MockComponent', 'cacheComponent', ComponentMockBase, decorateClass);
}
