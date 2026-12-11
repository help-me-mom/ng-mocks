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

import { MockedDirective } from './types';

const installDirective = (
  instance: object,
  vcr: ViewContainerRef,
  cdr: ChangeDetectorRef,
  element: ElementRef | null,
  template: TemplateRef<any> | null,
): void => {
  // Angular can supply a template to a directive that does not control rendering.
  coreDefineProperty(instance, '__element', element);
  coreDefineProperty(instance, '__template', template);
  coreDefineProperty(instance, '__viewContainer', vcr);
  coreDefineProperty(instance, '__vcr', vcr);
  coreDefineProperty(instance, '__cdr', cdr);
  coreDefineProperty(instance, '__isStructural', template && vcr);

  coreDefineProperty(instance, '__render', ($implicit?: any, variables?: Record<keyof any, any>) => {
    if (vcr && template) {
      vcr.clear();
      vcr.createEmbeddedView(template, { ...variables, $implicit });
      cdr.detectChanges();
    }
  });
};

class DirectiveMockBase extends LegacyControlValueAccessor implements OnInit {
  // istanbul ignore next
  public constructor(
    injector: Injector,
    ngControl: any, // NgControl
    cdr: ChangeDetectorRef,
    vcr: ViewContainerRef,
    element: ElementRef | null = null,
    template: TemplateRef<any> | null = null,
  ) {
    super(injector, ngControl);
    installDirective(this, vcr, cdr, element, template);
  }

  public ngOnInit(): void {
    const config = (this.__ngMocksConfig as any).config;
    if (config?.render) {
      const { $implicit, variables } =
        config.render === true
          ? {
              $implicit: undefined,
              variables: {},
            }
          : config.render;
      (this as any).__render($implicit, variables);
    }
  }
}

coreDefineProperty(DirectiveMockBase, 'parameters', [
  [Injector],
  [coreForm.NgControl || /* istanbul ignore next */ (() => undefined), new Optional(), new Self()],
  [ChangeDetectorRef],
  [ViewContainerRef],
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
