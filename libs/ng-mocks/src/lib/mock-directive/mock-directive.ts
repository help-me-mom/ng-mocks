import {
  ChangeDetectorRef,
  Directive,
  ElementRef,
  Injector,
  OnInit,
  Optional,
  Self,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

import coreDefineProperty from '../common/core.define-property';
import coreForm from '../common/core.form';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { Type } from '../common/core.types';
import { LegacyControlValueAccessor } from '../common/mock-control-value-accessor';
import decorateDeclaration from '../mock/decorate-declaration';
import getMock from '../mock/get-mock';
import { IMockBuilderConfigDirective } from '../mock-builder/types';
import { renderView } from '../mock-helper/render/func.render-view';

import { MockedDirective } from './types';

const installDirective = (
  instance: object,
  vcr: ViewContainerRef | null,
  cdr: ChangeDetectorRef | null,
  element: ElementRef | null,
  template: TemplateRef<any> | null,
): void => {
  // Angular can supply a template to a directive that does not control rendering.
  coreDefineProperty(instance, '__element', element ?? undefined);
  coreDefineProperty(instance, '__template', template ?? undefined);
  coreDefineProperty(instance, '__viewContainer', vcr ?? undefined);
  coreDefineProperty(instance, '__vcr', vcr ?? undefined);
  coreDefineProperty(instance, '__cdr', cdr ?? undefined);
  coreDefineProperty(instance, '__isStructural', !!template && !!vcr);

  coreDefineProperty(instance, '__render', ($implicit?: any, variables?: Record<keyof any, any>) => {
    if (vcr && template && cdr) {
      renderView(vcr, template, { ...variables, $implicit });
      cdr.detectChanges();
    }
  });
};

class DirectiveMockBase extends LegacyControlValueAccessor implements OnInit {
  // istanbul ignore next
  public constructor(
    injector: Injector,
    ngControl: any, // NgControl
    cdr: ChangeDetectorRef | null,
    vcr: ViewContainerRef | null,
    element: ElementRef | null = null,
    template: TemplateRef<any> | null = null,
  ) {
    super(injector, ngControl);
    installDirective(this, vcr, cdr, element, template);
  }

  public ngOnInit(): void {
    const { render } = this.__ngMocksConfig.config as IMockBuilderConfigDirective;
    if (render) {
      const { $implicit, variables } =
        render === true
          ? {
              $implicit: undefined,
              variables: {},
            }
          : render;
      (this as any).__render($implicit, variables);
    }
  }
}

coreDefineProperty(DirectiveMockBase, 'parameters', [
  [Injector],
  [coreForm.NgControl || /* istanbul ignore next */ (() => undefined), new Optional(), new Self()],
  [ChangeDetectorRef, new Optional()],
  [ViewContainerRef, new Optional()],
  [ElementRef, new Optional(), new Self()],
  [TemplateRef, new Optional(), new Self()],
]);

const decorateClass = (directive: Type<any>, mock: Type<any>): void => {
  const meta = coreReflectDirectiveResolve(directive);
  const options = decorateDeclaration(directive, mock, meta, {});
  Directive(options)(mock);
};

/**
 * MockDirectives creates an array of mock directive classes out of directives passed as parameters.
 *
 * @see https://ng-mocks.sudo.eu/api/MockDirective
 *
 * ```ts
 * TestBed.configureTestingModule({
 *   declarations: MockDirectives(
 *     Dep1Directive,
 *     Dep2Directive,
 *   ),
 * });
 * ```
 */
export function MockDirectives(...directives: Array<Type<any>>): Array<Type<MockedDirective<any>>> {
  return directives.map(MockDirective);
}

/**
 * MockDirective creates a mock directive class out of an arbitrary directive.
 *
 * @see https://ng-mocks.sudo.eu/api/MockDirective
 *
 * ```ts
 * TestBed.configureTestingModule({
 *   declarations: [
 *     MockDirective(Dep1Directive),
 *     MockDirective(Dep2Directive),
 *   ],
 * });
 * ```
 */
export function MockDirective<TDirective>(directive: Type<TDirective>): Type<MockedDirective<TDirective>> {
  return getMock(directive, 'd', 'MockDirective', 'cacheDirective', DirectiveMockBase, decorateClass);
}
