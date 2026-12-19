import { ChangeDetectorRef, DebugElement, DebugNode, InjectionToken } from '@angular/core';
import { getTestBed, TestBed, TestModuleMetadata } from '@angular/core/testing';

import coreDefineProperty from '../common/core.define-property';
import { flatten, getInjection } from '../common/core.helpers';
import { AnyDeclaration, AnyType } from '../common/core.types';
import funcGetName from '../common/func.get-name';
import { getRenderDeclaration } from '../common/func.get-registered-declaration';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
import funcImportExists from '../common/func.import-exists';
import { isNgDef } from '../common/func.is-ng-def';
import ngMocksStack from '../common/ng-mocks-stack';
import { getPipeWrappers } from '../common/ng-mocks-template-overrides';
import { getTestModuleOptions } from '../common/ng-mocks-test-module-metadata';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { getPointDirective } from '../mock-helper/crawl/crawl-by-declaration';
import { getFromView } from '../mock-helper/func.get-from-node';
import { ngMocks } from '../mock-helper/mock-helper';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import { getInstanceConstructor } from '../mock-service/helper.extract-property-descriptor';
import { createMockService } from '../mock-service/mock-service';

import { anchorInputs, getBindingKey, wrapperValueKeys } from './func.binding';
import funcCreateWrapper, { getRenderPipeName, RenderWrapper } from './func.create-wrapper';
import funcInstallPropReader, { extractParamKeys, installInputMirror } from './func.install-prop-reader';
import installZonelessInputScheduler from './func.install-zoneless-input-scheduler';
import funcReflectTemplate, { getTemplateMetadata } from './func.reflect-template';
import { IMockRenderFactoryOptions, MockedComponentFixture } from './types';

export interface MockRenderFactory<C = any, F extends keyof any = keyof C> {
  bindings: F[] | null | undefined;
  configureTestBed: () => void;
  declaration: AnyType<never>;
  <T extends Record<F, any>>(params?: Partial<T>, detectChanges?: boolean): MockedComponentFixture<C, T>;
}

// A template anchor is a DebugNode. Its embedded views are children of the generated wrapper.
const installAnchorQueries = (point: DebugNode, root: DebugElement) => {
  helperDefinePropertyDescriptor(point, 'children', { get: () => root.children });
  helperDefinePropertyDescriptor(point, 'childNodes', {
    get: () => {
      const children = [];
      for (const child of root.childNodes) {
        if (child.nativeNode !== point.nativeNode) {
          children.push(child);
        }
      }
      return children;
    },
  });
  coreDefineProperty(point, 'query', root.query.bind(root));
  coreDefineProperty(point, 'queryAll', root.queryAll.bind(root));
  coreDefineProperty(point, 'queryAllNodes', (predicate: (node: DebugNode) => boolean) =>
    root.queryAllNodes(node => node.nativeNode !== point.nativeNode && predicate(node)),
  );
};

const renderDeclaration = (fixture: any, template: any, params: any, inputs: readonly PropertyKey[]): void => {
  // Angular rebuilds the list of debug children on each read.
  const root = fixture.debugElement;
  const directiveTarget = isNgDef(template, 'd');
  // A directive can insert views before its template anchor.
  const children = directiveTarget ? root.childNodes : root.children;
  const child = directiveTarget && children.length > 1 ? ngMocks.reveal(root, template, children[0]) : children[0];
  const name = child?.nativeNode.nodeName;
  fixture.point = child && (directiveTarget || (name !== '#text' && name !== '#comment')) ? child : root;
  if (directiveTarget) {
    if (name === '#comment') {
      anchorInputs.set(child.nativeNode, inputs);
      installAnchorQueries(fixture.point, root);
    }
    const directive = getPointDirective(fixture.point, template);
    helperDefinePropertyDescriptor(fixture.point, 'componentInstance', {
      get: () => directive ?? ngMocks.get(fixture.point, template),
    });
  } else if (isNgDef(template, 'p')) {
    // View Engine stores the interpolation in the text child's view.
    // The injector can have a separate instance of the same pipe.
    const source = getSourceOfMock(template);
    helperDefinePropertyDescriptor(fixture.point, 'componentInstance', {
      get: () => getFromView([], root.childNodes[0], source)[0],
    });
  }
  tryWhen(!params, () => funcInstallPropReader(fixture.componentInstance, fixture.point.componentInstance));
};

const renderInjection = (
  fixture: any,
  template: any,
  params: any,
  bindings: Array<keyof any>,
  valueKeys: string[],
): void => {
  const testBed = getTestBed();
  const notFoundValue = {};
  // A render can provide its own service, token or injectable pipe on the wrapper.
  const root = fixture.debugElement;
  const instance =
    root.providerTokens.indexOf(template) === -1
      ? isNgDef(template, 'p')
        ? testBed.inject
          ? testBed.inject(template, notFoundValue)
          : /* istanbul ignore next */ (testBed as typeof testBed & { get: typeof testBed.inject }).get(
              template,
              notFoundValue,
            )
        : getInjection(template)
      : root.injector.get(template);
  if (instance === notFoundValue) {
    throw new Error(
      [
        `Cannot render ${funcGetName(template)}.`,
        'Did you forget to set $implicit param, or add the pipe to providers?',
        'https://ng-mocks.sudo.eu/guides/pipe',
      ].join(' '),
    );
  }
  if (params) {
    ngMocks.stub(instance, params);
  }
  fixture.point = createMockService(DebugElement, undefined, {
    childNodes: [],
    children: [],
    componentInstance: instance,
    nativeElement: createMockService(HTMLElement),
  });
  funcInstallPropReader(fixture.componentInstance, fixture.point.componentInstance, bindings, true, valueKeys);
};

const tryWhen = (flag: boolean, callback: () => void) => {
  if (!flag) {
    return;
  }
  try {
    // ivy throws Error: Expecting instance of DOM Element
    callback();
  } catch {
    // nothing to do
  }
};

const fixtureMessage = [
  'Forgot to flush TestBed?',
  'MockRender cannot be used without a reset after TestBed.get / TestBed.inject / TestBed.createComponent and another MockRender in the same test.',
  'If you want to mock a service before rendering, consider usage of MockRenderFactory or MockInstance.',
  'To flush TestBed, add a call of ngMocks.flushTestBed() before the call of MockRender, or pass `reset: true` to MockRender options.',
].join(' ');

const handleFixtureError = (e: any) => {
  const error = new Error(fixtureMessage);
  coreDefineProperty(error, 'parent', e);
  throw error;
};

// Token and plain-text renders do not have a child component CDR. The lookup is
// intentionally best-effort so MockRender keeps supporting every render shape.
const getFixturePointChangeDetectorRef = (fixture: any): undefined | ChangeDetectorRef => {
  const point = fixture.point;
  // Only the compiled definition distinguishes implicit OnPush from explicit Eager.
  if (!point || point === fixture.debugElement) {
    return undefined;
  }
  const instance = point.componentInstance;
  if (instance && getInstanceConstructor(instance)?.ɵcmp?.onPush === true) {
    return undefined;
  }
  try {
    return point.injector.get(ChangeDetectorRef);
  } catch {
    return undefined;
  }
};

// When the fixture checks its own host view, Angular already traverses the
// attached children. Only a separate host view needs a second detector.
export const patchPointDetectChanges = (fixture: any): void => {
  if (!fixture.hostView || fixture.hostView === fixture.changeDetectorRef) {
    return;
  }
  const detectChanges = fixture.detectChanges.bind(fixture);
  fixture.detectChanges = (checkNoChanges = true) => {
    detectChanges(checkNoChanges);

    const pointCdr = getFixturePointChangeDetectorRef(fixture);
    if (pointCdr) {
      pointCdr.detectChanges();
      if (checkNoChanges) {
        fixture.checkNoChanges();
      }
    }
  };
};

const flushTestBed = (flags: Record<string, any>): void => {
  const globalFlags = ngMocksUniverse.global.get('flags');
  const testBed: any = getTestBed();
  // TestBed.get / inject can now intentionally seed mocked declaration instances, so MockRender keeps
  // warning about stale TestBed state when a previous render or manual createComponent already exists.
  if (flags.reset || (!testBed._instantiated && !testBed._testModuleRef)) {
    ngMocks.flushTestBed();
  } else if (globalFlags.onTestBedFlushNeed !== 'throw') {
    if (globalFlags.onTestBedFlushNeed === 'warn') {
      console.warn(fixtureMessage);
    }
    ngMocks.flushTestBed();
  }
};

const installFactory = (ctor: RenderWrapper, options: IMockRenderFactoryOptions) => {
  const testBed: TestBed & {
    _compiler?: {
      declarations?: Array<AnyType<any>>;
    };
    _declarations?: Array<AnyType<any>>;
    declarations?: Array<AnyType<any>>;
  } = getTestBed();
  // istanbul ignore next
  const existing = testBed._compiler?.declarations || testBed.declarations || testBed._declarations;
  const installed = existing && existing.indexOf(ctor) !== -1;
  if (!installed || options.reset) {
    flushTestBed(options);
  }
  if (!installed) {
    // TestBed resets discard the generated selector along with the wrapper.
    if (ctor.middleware) {
      funcReflectTemplate(ctor.middleware);
    }
    try {
      const declarations: Array<AnyType<any>> = [];
      if (ctor.wrapperDirective) {
        declarations.push(ctor.wrapperDirective);
      }
      declarations.push(ctor);
      const moduleDef: TestModuleMetadata = {
        ...getTestModuleOptions(),
        declarations,
      };
      TestBed.configureTestingModule(moduleDef);
    } catch (error) {
      handleFixtureError(error);
    }
  }
};

const generateFactory = (
  keys: undefined | null | Array<keyof any>,
  template: any,
  options: IMockRenderFactoryOptions,
) => {
  // Angular aliases are strings. Keep the original keys on the public factory.
  const bindings = keys && keys.slice();
  if (bindings) {
    for (let index = 0; index < bindings.length; index += 1) {
      bindings[index] = getBindingKey(bindings[index]);
    }
  }
  // Keep the factory's provider lists even if a later TestBed override changes its template.
  const { providers, viewProviders } = options;
  const scope = {
    providers: providers && flatten(providers),
    viewProviders: viewProviders && flatten(viewProviders),
  };
  const renderTarget = isNgDef(template, 'c') || isNgDef(template, 'd');
  let active = template;
  const createWrapper = (current?: RenderWrapper) => {
    // The selector, bindings and generated subtype must all use the same declaration.
    active = renderTarget ? getRenderDeclaration(template) : template;
    const meta = renderTarget ? getTemplateMetadata(active) : {};

    return funcCreateWrapper(active, meta, bindings, scope, current);
  };
  const result = (params: any, detectChanges?: boolean) => {
    result.configureTestBed();
    const componentCtor = result.declaration;
    const fixture: any = TestBed.createComponent(componentCtor);

    if (fixture.zonelessEnabled) {
      // In zoneless mode Angular routes fixture.detectChanges through ApplicationRef.tick(),
      // which changes follow-up MockRender change detection versus the historical zone-based path.
      // Rebinding detectChanges to ChangeDetectorRef keeps later renders and checkNoChanges behavior
      // aligned with what ng-mocks expects across the supported Angular versions.
      const cdr = fixture.debugElement.injector.get(ChangeDetectorRef);
      fixture.detectChanges = (checkNoChanges = true) => {
        cdr.detectChanges();
        if (checkNoChanges) {
          fixture.checkNoChanges();
        }
      };
    }

    const source = params ?? {};
    const valueKeys = [...componentCtor.inputBindings, ...(options.valueKeys ?? [])];
    let inputBindings: Array<keyof any> = componentCtor.inputBindings;
    if (typeof template === 'string') {
      // Custom templates have no declaration metadata; their params are the binding context.
      inputBindings = bindings ?? extractParamKeys(source);
    } else if (renderPipe) {
      inputBindings = ['$implicit'];
      valueKeys.push('$implicit');
    } else if (bindings) {
      inputBindings = inputBindings.filter(input => bindings.indexOf(input) !== -1);
    }
    // Factories sharing a wrapper declaration can select different callable values.
    wrapperValueKeys.set(fixture.componentInstance, valueKeys);
    if (params || bindings?.length) {
      funcInstallPropReader(
        fixture.componentInstance,
        source,
        bindings ?? [],
        bindings ? false : componentCtor.inputBindings,
        valueKeys,
      );
    }
    if (!params) {
      // Route field writes through Angular before the point's other properties are mirrored.
      for (const [name, input] of componentCtor.inputAliases) {
        installInputMirror(fixture.componentInstance, name, input);
      }
    }
    if (fixture.zonelessEnabled) {
      installZonelessInputScheduler(fixture, inputBindings);
    }
    coreDefineProperty(fixture, 'ngMocksStackId', ngMocksUniverse.global.get('bullet:stack:id'));

    if (detectChanges ?? options.detectChanges ?? true) {
      fixture.detectChanges();
    }

    if (typeof template === 'string' || renderTarget || renderPipe) {
      renderDeclaration(fixture, active, params, inputBindings);
    } else {
      renderInjection(fixture, template, params, bindings ?? [], valueKeys);
    }

    patchPointDetectChanges(fixture);

    return fixture;
  };
  result.declaration = createWrapper();
  const renderPipe = result.declaration.tpl && isNgDef(template, 'p');
  result.bindings = keys;
  result.configureTestBed = () => {
    const wrappers = renderPipe ? getPipeWrappers(template, getRenderPipeName) : undefined;
    // TestBed can change the selector, pipe name, public aliases or nested hosts before installation.
    if (renderTarget || (wrappers && !wrappers.has(result.declaration))) {
      result.declaration = createWrapper(result.declaration);
    }
    installFactory(result.declaration, options);
    wrappers?.add(result.declaration);
  };

  return result;
};

/**
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent>(
  template: InjectionToken<MComponent>,
  bindings?: undefined | null,
  options?: IMockRenderFactoryOptions,
): MockRenderFactory<MComponent, never>;

/**
 * MockRenderFactory is a delayed version of MockRender.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent>(
  template: AnyType<MComponent>,
  bindings: undefined | null,
  options?: IMockRenderFactoryOptions,
): MockRenderFactory<MComponent, keyof MComponent>;

/**
 * MockRenderFactory is a delayed version of MockRender.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent, TKeys extends keyof any>(
  template: AnyType<MComponent>,
  bindings: TKeys[],
  options?: IMockRenderFactoryOptions,
): MockRenderFactory<MComponent, TKeys>;

/**
 * MockRenderFactory is a delayed version of MockRender.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent, TKeys extends keyof any = keyof any>(
  template: AnyType<MComponent>,
  bindings: TKeys[],
  options?: IMockRenderFactoryOptions,
): MockRenderFactory<MComponent, TKeys>;

/**
 * Without params we should not autocomplete any keys of any types.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent>(
  template: AnyType<MComponent>,
): MockRenderFactory<MComponent, keyof MComponent>;

/**
 * An empty string does not have point.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory(template: ''): MockRenderFactory<void, never>;

/**
 * Without params we should not autocomplete any keys of any types.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent = void>(template: string): MockRenderFactory<MComponent>;

/**
 * MockRenderFactory is a delayed version of MockRender.
 *
 * @see https://ng-mocks.sudo.eu/api/MockRender#factory
 */
export function MockRenderFactory<MComponent = void, TKeys extends keyof any = keyof any>(
  template: string,
  bindings: TKeys[],
  options?: IMockRenderFactoryOptions,
): MockRenderFactory<MComponent, TKeys>;

export function MockRenderFactory<MComponent, TKeys extends keyof any>(
  template: string | AnyDeclaration<MComponent>,
  bindings?: undefined | null | TKeys[],
  options: IMockRenderFactoryOptions = {},
): any {
  funcImportExists(template, 'MockRender');

  // The generated template and every delayed fixture must use the same keys.
  const keys = bindings && bindings.slice();
  const factory = generateFactory(keys, template, options);
  if (options.configureTestBed ?? ngMocksStack.length > 0) {
    factory.configureTestBed();
  }

  return factory;
}
