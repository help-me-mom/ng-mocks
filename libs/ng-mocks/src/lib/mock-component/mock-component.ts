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

type RenderContext = Record<string, unknown>;
type RenderedViews = Map<unknown, Array<EmbeddedViewRef<RenderContext> | undefined>>;

const applyContext = (view: EmbeddedViewRef<RenderContext>, context: RenderContext): void => {
  for (const key of Object.keys(view.context)) {
    view.context[key] = undefined;
  }
  for (const key of Object.keys(context)) {
    view.context[key] = context[key];
  }
  view.markForCheck();
};

const updateViews = (
  vcr: ViewContainerRef,
  templates: unknown[],
  previous: RenderedViews,
  indices: number[] | undefined,
  context?: RenderContext,
): RenderedViews => {
  const selected = (index: number) => !indices || indices.indexOf(index) !== -1;
  // Validate the entire selection before changing a view or its context.
  if (
    context &&
    templates.some((template, index) => selected(index) && !!template && !(template instanceof TemplateRef))
  ) {
    throw new Error('Cannot find TemplateRef');
  }

  const current: RenderedViews = new Map();
  const visible: EmbeddedViewRef<RenderContext>[] = [];
  for (let index = 0; index < templates.length; index += 1) {
    const template = templates[index];
    if (!(template instanceof TemplateRef)) {
      continue;
    }
    // Query positions can change. Match each occurrence by its anchor, including hidden slots.
    const anchor = template.elementRef.nativeElement;
    const entries = current.get(anchor) ?? [];
    let view = previous.get(anchor)?.shift();
    if (selected(index)) {
      if (context) {
        view = view ?? vcr.createEmbeddedView(template, {});
        applyContext(view, context);
      } else {
        view?.destroy();
        view = undefined;
      }
    }
    if (view) {
      visible.push(view);
    }
    entries.push(view);
    current.set(anchor, entries);
  }
  for (const entries of previous.values()) {
    for (const view of entries) {
      view?.destroy();
    }
  }
  // Removing stale views already shifts their siblings into place. A move
  // would detach their DOM nodes and blur a focused editor.
  for (let position = 0; position < visible.length; position += 1) {
    const view = visible[position];
    // View Engine wraps the view again on get(), but each context stays unique.
    const currentView = vcr.get(position);
    if (!currentView || !('context' in currentView) || currentView.context !== view.context) {
      vcr.move(view, position);
    }
  }
  return current;
};

const mixRender = (instance: MockConfig & Record<keyof any, any>, cdr: ChangeDetectorRef | null): void => {
  type TemplateSelector = string | [string, ...number[]];
  const update = (query: TemplateSelector, context?: RenderContext): void => {
    const [type, key, selector, indices] = getKey(query);
    const block = `ngMocksRender_${type}_${selector}`;
    const views = `ngMocksRender_views_${type}_${selector}`;
    // A mock injected by a module has no view. Hiding must never create a block.
    if (!cdr || (!context && !instance[block])) {
      return;
    }
    if (!context && !indices) {
      instance[block].destroy();
      instance[block] = undefined;
      instance[views] = undefined;
      cdr.detectChanges();
      return;
    }

    const vcr = mixRenderPrepareVcr(instance, type, selector, cdr);
    if (!vcr) {
      return;
    }
    const property = instance[key];
    const templates = property instanceof QueryList ? property.toArray() : [property];
    instance[views] = updateViews(vcr, templates, instance[views] ?? new Map(), indices, context);
    cdr.detectChanges();
  };

  coreDefineProperty(instance, '__render', (query: TemplateSelector, $implicit?: unknown, variables?: RenderContext) =>
    update(query, { ...variables, $implicit }),
  );
  coreDefineProperty(instance, '__hide', (query: TemplateSelector) => update(query));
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
