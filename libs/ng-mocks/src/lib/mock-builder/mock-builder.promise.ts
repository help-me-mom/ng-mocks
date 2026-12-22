import { InjectionToken, NgModule } from '@angular/core';
import { TestBedStatic, TestModuleMetadata } from '@angular/core/testing';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { NG_MOCKS_ROOT_PROVIDERS } from '../common/core.tokens';
import { Type } from '../common/core.types';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import funcGetName from '../common/func.get-name';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgModuleDefWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { isStandalone } from '../common/func.is-standalone';
import orderImports from '../common/func.order-imports';
import { resolveModuleEntry } from '../common/func.resolve-module-entry';
import { originalProvider, providerKeys } from '../common/func.resolve-provider';
import resolveReplacement from '../common/func.resolve-replacement';
import { builderDefaults } from '../common/ng-mocks-test-bed-providers';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { rememberReplacementTemplates } from '../mock-module/replacement-templates';
import { TrackedValues, trackValue } from '../mock-service/helper.track-values';

import { mockBuilderProvider } from './mock-builder';
import { MockBuilderStash } from './mock-builder-stash';
import addRequestedProviders from './promise/add-requested-providers';
import applyPlatformModules from './promise/apply-platform-modules';
import createNgMocksOverridesToken from './promise/create-ng-mocks-overrides-token';
import createNgMocksToken from './promise/create-ng-mocks-token';
import createNgMocksTouchesToken from './promise/create-ng-mocks-touches-token';
import createRuntimeInjectProvider from './promise/create-runtime-inject-provider';
import getRootDependencyPolicies, { collectRootDependencySettings } from './promise/get-root-dependency-policies';
import handleEntryComponents from './promise/handle-entry-components';
import handleRootProviders from './promise/handle-root-providers';
import initNgModules from './promise/init-ng-modules';
import initUniverse from './promise/init-universe';
import parseMockArguments, { defaultMock } from './promise/parse-mock-arguments';
import { BuilderData, BuilderRequest, ResolvedBuilderData } from './promise/types';
import {
  IMockBuilder,
  IMockBuilderConfig,
  IMockBuilderConfigAll,
  IMockBuilderProvider,
  IMockBuilderResult,
} from './types';

const normaliseModule = (
  input: any,
): {
  def: Type<any>;
  providers?: NgModule['providers'];
} => {
  const module = funcExtractForwardRef(input);
  const ngModule = module && typeof module === 'object' && module.ngModule;
  return typeof ngModule === 'function'
    ? { def: funcExtractForwardRef(ngModule), providers: module.providers }
    : { def: module, providers: undefined };
};

// Keep the cached request separate from the decisions made during dependency discovery.
export const cloneBuilderData = (data: BuilderData): BuilderData => {
  return {
    ...data,
    configDef: new Map(data.configDef),
    moduleImports: [...data.moduleImports],
    defValue: new Map(data.defValue),
    excludeDef: new Set(data.excludeDef),
    keepDef: new Set(data.keepDef),
    mockDef: new Set(data.mockDef),
    providerDef: new Map(data.providerDef),
    replaceDef: new Set(data.replaceDef),
  };
};

const getBuildParams = (data: BuilderData): BuilderData => {
  const params = cloneBuilderData(data);
  // Compare the original pipe handler across requests. Only the build needs the injectable shape.
  for (const [def, value] of params.defValue) {
    if (typeof value === 'function' && params.mockDef.has(def) && isNgDef(def, 'p')) {
      params.defValue.set(def, { transform: value });
    }
  }
  const rootProviderDefault = data.configDef.has(NG_MOCKS_ROOT_PROVIDERS)
    ? undefined
    : ngMocksUniverse.getDefaults().get(NG_MOCKS_ROOT_PROVIDERS)?.[0];
  if (rootProviderDefault === 'keep' || rootProviderDefault === 'mock') {
    params.configDef.set(NG_MOCKS_ROOT_PROVIDERS, data.configDefault);
    if (rootProviderDefault === 'keep') {
      params.keepDef.add(NG_MOCKS_ROOT_PROVIDERS);
    } else {
      params.mockDef.add(NG_MOCKS_ROOT_PROVIDERS);
    }
  }

  return params;
};

const setConfigDef = (
  data: BuilderRequest,
  def: Type<unknown> | InjectionToken<unknown> | string,
  config?: IMockBuilderConfig,
): void => {
  if (config || !data.configDef.has(def)) {
    // Apply mode defaults only after reading the declaration's defaults at build time.
    data.configDef.set(def, config ?? {});
  }
};

const wipe = (
  data: BuilderRequest,
  def: Type<unknown> | InjectionToken<unknown> | string,
  preserveWrappers = false,
): void => {
  if (!preserveWrappers) {
    if (data.moduleImports.length > 0 && (data.keepDef.has(def) || data.mockDef.has(def))) {
      data.moduleImports = data.moduleImports.filter(entry => entry.ngModule !== def);
    }
    data.keepDef.delete(def);
    data.mockDef.delete(def);
  }
  data.defValue.delete(def);
  data.pendingMocks?.delete(def);
  data.excludeDef.delete(def);
  if (data.providers.length > 0) {
    data.providers.push({ remove: def });
  }
  data.replaceDef.delete(def);
};

const selectDef = (
  data: BuilderRequest,
  mode: 'keepDef' | 'mockDef',
  { def, providers }: ReturnType<typeof normaliseModule>,
) => {
  // A repeated module contributes a distinct provider list at each import position.
  const imported = isNgDef(def, 'm') || isStandalone(def);
  const repeated = imported && data[mode].has(def);
  wipe(data, def, repeated);
  data[mode].add(def);
  if (providers || (imported && !repeated)) {
    data.moduleImports.push({ ngModule: def, providers: providers && [...providers] });
  }
};

// The request snapshot covers supplied recipes. A caller can also edit generated providers returned by build().
const trackGeneratedProviders = (
  providers: unknown[],
  supplied: ReadonlySet<unknown>,
  explicit?: ReadonlyMap<unknown, unknown>,
  defaults?: Set<object>,
) => {
  for (const provider of providers) {
    if (provider && typeof provider === 'object' && !supplied.has(provider) && 'provide' in provider) {
      if (
        explicit &&
        !explicit.has(provider.provide) &&
        ngMocksUniverse.getDefaults().get(provider.provide)?.[0] === 'mock'
      ) {
        defaults ??= new Set();
        defaults.add(provider);
      }
      const deps = trackValue(provider, providerKeys)!.properties.get('deps')?.value;
      if (Array.isArray(deps)) {
        trackValue(deps);
      }
    }
  }
  return defaults;
};

// Node aliases and constructor parameters can share a forward reference.
// Never force an excluded provider to run just to make a build reusable.
const getDependencyRefs = (resolver: CoreDefStack<unknown, unknown>) => {
  for (const [owner, ref] of resolver.nodeAliases) {
    if (resolver.forwardRefs.has(ref)) {
      resolver.dependencyRefs.set(ref, resolver.forwardRefs.get(ref));
    } else if (readMockOf(ngMocksUniverse.builtDeclarations.get(owner) ?? resolver.get(owner)) !== owner) {
      // Angular can still resolve a real provider. Generated mocks already selected their aliases and form proxies.
      return undefined;
    }
  }
  return resolver.dependencyRefs;
};

export const buildModule = (
  { defaultConfigs, forwardRefs, ...data }: ResolvedBuilderData,
  discovery?: CoreDefStack<unknown, unknown>,
) => {
  const stash = new MockBuilderStash();
  stash.backup();
  const defStack = new CoreDefStack(forwardRefs);
  // Mixed TestBed metadata has already resolved imports and wrapper getters. Keep the builder's decisions isolated.
  if (discovery) {
    for (const [source, entry] of discovery.moduleEntries) {
      defStack.moduleEntries.set(source, entry);
    }
  }
  ngMocksUniverse.config.set('mockNgDefResolver', defStack);
  ngMocksUniverse.flags.add('hasRootModule');

  try {
    const params = getBuildParams(data);
    const providerDependencies = new Set<unknown>();
    const remappedValues: TrackedValues = new Map();
    ngMocksUniverse.config.set('ngMocksProviderDependencies', providerDependencies);
    ngMocksUniverse.config.set('ngMocksRemappedValues', remappedValues);
    ngMocksUniverse.config.set('ngMocksRequestedProviders', params.providerDef);

    const { entriesByModule, supplied } = initUniverse(params, defaultConfigs);
    const { missingDependencyPolicy, ...ngModule } = initNgModules(params, entriesByModule);
    if (
      params.moduleImports.length > entriesByModule.size ||
      (params.moduleImports.length > 1 && params.moduleImports.some(entry => isStandalone(entry.ngModule)))
    ) {
      // Keep MockBuilder's precedence between mocked and retained modules.
      ngModule.imports = orderImports(ngModule.imports, [
        ...params.moduleImports.filter(entry => params.mockDef.has(entry.ngModule)),
        ...params.moduleImports.filter(entry => params.keepDef.has(entry.ngModule)),
      ]);
    }
    const { moduleProviders, nativeModules, recipes } = addRequestedProviders(ngModule, params, defStack);
    const rootDependencySettings = collectRootDependencySettings(params.configDef, defaultConfigs);
    const rootDependencies = getRootDependencyPolicies(rootDependencySettings);
    const fallbacks = handleRootProviders(ngModule, params, defStack, rootDependencies);
    handleEntryComponents(ngModule);
    applyPlatformModules();

    const runtimeInjectProvider = createRuntimeInjectProvider(
      params.keepDef,
      params.configDef,
      ngModule.providers,
      params.configDefault.dependency !== true,
      rootDependencies,
      rootDependencySettings.keys(),
      params.mockDef.has(NG_MOCKS_ROOT_PROVIDERS),
      params.excludeDef,
    );
    if (runtimeInjectProvider) {
      ngModule.providers.push(runtimeInjectProvider);
    }

    const defaults = trackGeneratedProviders(ngModule.providers, supplied, data.configDef, fallbacks);
    // A wrapper can keep individual recipes even when its module is mocked.
    const wrapperProviders = new Set<object>();
    for (const entry of ngModule.imports) {
      if (isNgModuleDefWithProviders(entry) && entry.providers) {
        trackGeneratedProviders(entry.providers, supplied);
        for (const provider of flatten(entry.providers)) {
          // A later registration can replace a wrapper recipe without removing it from Angular.
          const selection = resolveModuleEntry(provider);
          if (selection.registration && (recipes.get(selection.token) ?? []).indexOf(selection.registration) === -1) {
            selection.superseded = true;
            continue;
          }
          wrapperProviders.add(originalProvider(provider));
        }
      }
    }

    const touches = createNgMocksTouchesToken(ngMocksUniverse.touches, params);
    rememberReplacementTemplates(touches.useValue);
    builderDefaults.set(touches.useValue, {
      explicit: data.configDef,
      omittedMulti: ngMocksUniverse.config.get('ngMocksMulti'),
      providers: defaults,
    });
    ngModule.providers.push(
      createNgMocksToken(),
      touches,
      createNgMocksOverridesToken(params.replaceDef, params.defValue),
      mockBuilderProvider as never,
    );

    return {
      ngModule,
      wrapperProviders,
      moduleEntries: defStack.moduleEntries,
      missingDependencyPolicy,
      resolved: params.configDef,
      dependencyRefs: getDependencyRefs(defStack),
      providerDependencies,
      nativeModules,
      moduleProviders,
      remappedValues,
      rootDependencies: rootDependencySettings,
    };
  } finally {
    ngMocksUniverse.flags.delete('hasRootModule');
    ngMocksUniverse.config.delete('mockNgDefResolver');
    stash.restore();
  }
};

export interface MockBuilderPromise {
  [Symbol.toStringTag]: 'Promise';
}

interface BuilderState {
  beforeCC: Set<(testBed: TestBedStatic) => void>;
  discovery?: CoreDefStack<unknown, unknown>;
  request: BuilderRequest;
}

// Keep internal names available to MockBuilder.extend.
const builderStates = new WeakMap<MockBuilderPromise, BuilderState>();

export const getBuilderState = (builder: MockBuilderPromise) => builderStates.get(builder)!;

export abstract class MockBuilderPromise implements IMockBuilder {
  public constructor(configDefault: IMockBuilderConfigAll, discovery?: CoreDefStack<unknown, unknown>) {
    const request: BuilderRequest = {
      configDefault,
      configDef: new Map(),
      moduleImports: [],
      defValue: new Map(),
      excludeDef: new Set(),
      keepDef: new Set(),
      mockDef: new Set(),
      providers: [],
      replaceDef: new Set(),
    };
    builderStates.set(this, { beforeCC: new Set(), discovery, request });
    // istanbul ignore else
    if (typeof Symbol !== 'undefined') {
      (this as any)[Symbol.toStringTag] = 'Promise';
    }
  }

  public beforeCompileComponents(callback: (testBed: TestBedStatic) => void): this {
    getBuilderState(this).beforeCC.add(callback);

    return this;
  }

  public abstract build(): TestModuleMetadata;

  // istanbul ignore next
  public async catch(reject?: ((reason: any) => PromiseLike<never>) | undefined | null): Promise<IMockBuilderResult> {
    return this.then().catch(reject);
  }

  public exclude(input: unknown): this {
    const def = funcExtractForwardRef(input);
    const data = getBuilderState(this).request;
    wipe(data, def);
    data.excludeDef.add(def);
    setConfigDef(data, def);

    return this;
  }

  // istanbul ignore next
  public async finally(callback?: (() => void) | null | undefined): Promise<IMockBuilderResult> {
    return this.then().finally(callback);
  }

  public keep(input: any, config?: IMockBuilderConfig): this {
    const definition = normaliseModule(input);
    const data = getBuilderState(this).request;
    selectDef(data, 'keepDef', definition);
    setConfigDef(data, definition.def, config);

    return this;
  }

  public mock(input: any, a1?: any, a2?: any): this {
    const definition = normaliseModule(input);
    const { def } = definition;

    const { config, mock, pending } = parseMockArguments(
      def,
      arguments.length > 1 && a1 !== input ? a1 : defaultMock,
      a2,
    );
    if (isNgDef(mock) && isNgDef(def) && !isNgDef(def, 't')) {
      throw new Error(
        [
          `MockBuilder.mock(${funcGetName(def)}) received a class when its shape is expected.`,
          'Please try ngMocks.defaultMock instead.',
        ].join(' '),
      );
    }

    const data = getBuilderState(this).request;
    selectDef(data, 'mockDef', definition);

    if (pending) {
      (data.pendingMocks ??= new Set()).add(def);
    }
    if (mock !== defaultMock) {
      data.defValue.set(def, mock);
    }
    setConfigDef(data, def, config);

    return this;
  }

  public provide(def: IMockBuilderProvider): this {
    const data = getBuilderState(this).request;
    for (const provider of flatten(def)) {
      data.providers.push({ provider });
    }

    return this;
  }

  public replace(from: Type<any>, to: Type<any>, config?: IMockBuilderConfig): this {
    const { source, destination } = resolveReplacement(from, to, ', for Providers use `.mock` or `.provide`');

    const data = getBuilderState(this).request;
    wipe(data, source);
    data.replaceDef.add(source);
    data.defValue.set(source, destination);
    setConfigDef(data, source, config);

    return this;
  }

  public abstract then<TResult1 = IMockBuilderResult>(
    fulfill?: ((value: IMockBuilderResult) => PromiseLike<TResult1>) | undefined | null,
    reject?: ((reason: any) => PromiseLike<any>) | undefined | null,
  ): Promise<TResult1>;
}
