import { Component, Directive, ExistingProvider, Injector, NgModule } from '@angular/core';
import { getTestBed, MetadataOverride, TestBed, TestBedStatic } from '@angular/core/testing';

import { recordNativeOverride, startNativeChange } from '../mock-helper/mock-helper.faster-overrides';
import { resetReplacementTemplates } from '../mock-module/replacement-templates';
import funcInheritDefinition from '../mock-render/func.inherit-definition';
import helperCreateClone from '../mock-service/helper.create-clone';

import coreDefineProperty from './core.define-property';
import { flatten, forwardedProvider } from './core.helpers';
import { AnyDeclaration, AnyType, Type } from './core.types';
import { funcExtractDeps } from './func.extract-deps';
import { getSourceOfMock } from './func.get-source-of-mock';
import { resolveModuleEntry, withMockResolver } from './func.resolve-module-entry';
import { observeFormDeclaration, preserveFormControl, resetFormDeclarations } from './ng-mocks-form-declarations';
import {
  generatedLists,
  invalidateBuild,
  invalidateModule,
  queuedModule,
  resolveModuleOverrides,
} from './ng-mocks-module-overrides';
import { observeModuleProviders, resetModuleProviders } from './ng-mocks-module-providers';
import { appliedModuleOverrides, applyModuleOverride, replayModuleOverrides } from './ng-mocks-module-registration';
import {
  changes,
  changesBindings,
  changesDependencies,
  getOverriddenModules,
  hasBindingOverrides,
  hasInheritedBindingOverrides,
  Override,
  OverrideKey,
  OverrideRecord,
  overrides,
} from './ng-mocks-override-queue';
export { hasInheritedBindingOverrides } from './ng-mocks-override-queue';
export { hasBindingOverrides } from './ng-mocks-override-queue';
export { getOverriddenModules } from './ng-mocks-override-queue';
export { getBindingOverrides } from './ng-mocks-override-queue';
import { refreshPipeWrappers, resetPipeWrappers } from './ng-mocks-pipe-wrappers';
import { observeAliases, observeRootAliases, resetAliases } from './ng-mocks-provider-aliases';
import { beforeCompilation, syncProviderDefaults, testBedDefaults } from './ng-mocks-test-bed-providers';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

type NativeOverrides = Pick<TestBedStatic, Exclude<OverrideKey, 'overrideModule'>> & {
  overrideModule?: TestBedStatic['overrideModule'];
};
type CompileTypes = (() => unknown) & { ngMocksTemplateOverridesPatched?: boolean };
export type OverrideTestBed = NativeOverrides & {
  _moduleOverrides?: Array<[Type<unknown>, MetadataOverride<NgModule>]>;
  _compiler?: {
    platform?: { injector: Injector };
    applyProviderOverrides?: () => void;
    compileTypesSync?: CompileTypes;
    componentToModuleScope?: Map<Type<unknown>, unknown>;
    initialNgDefs?: Map<unknown, Map<string, PropertyDescriptor>>;
    pendingComponents?: Set<Type<unknown>>;
    pendingDirectives?: Set<Type<unknown>>;
    seenComponents?: Set<Type<unknown>>;
    seenDirectives?: Set<Type<unknown>>;
    resolvers?: Record<'component' | 'directive', OverrideResolver> & {
      module?: { resolve(type: Type<unknown>): NgModule | null };
    };
  } | null;
  createComponent?: TestBedStatic['createComponent'];
  ngMocksTemplateOverrides?: NativeOverrides;
};
type Middleware = ExistingProvider & { provide: Type<unknown>; useExisting: Type<unknown> };
interface OverrideResolver {
  overrides?: Map<unknown, unknown>;
  resolve(type: AnyType<unknown>): Directive | null;
}

// TestBed installs the override hooks once, even when both package entries create factories.
const { middleware, templateDeclarations, pendingImports, registered } = getGlobalState('template:overrides', () => ({
  registered: {} as { mocks?: ReadonlyMap<unknown, unknown>; scope?: object },
  pendingImports: new Set<(type?: Type<unknown>) => void>(),
  middleware: new Map<AnyType<unknown>, Middleware>(),
  templateDeclarations: new Set<Type<unknown>>(),
}));

const testBed: typeof TestBed & {
  ngMocksOverrides?: Map<Type<unknown>, { override: Override }>;
} = TestBed;

export const getTemplateMiddleware = (type: AnyType<unknown>) => middleware.get(type)?.useExisting;

export const rememberTemplateDeclaration = (declaration: Type<unknown>): void => {
  templateDeclarations.add(declaration);
};

export { pendingImports, registered, templateDeclarations };

// A kept provider may name a token declared after configureTestingModule.
// Preserve registration order if the caller configures TestBed again.
const queued = getGlobalState('template:configuration', () => ({ pending: [] as Array<() => void>, running: false }));

const configurePending = () => {
  queued.running = true;
  try {
    for (const configure of queued.pending.splice(0)) {
      configure();
    }
  } finally {
    queued.running = false;
  }
};

export const deferConfiguration = (needsToken: () => boolean, configure: () => void) => {
  if (queued.running || (queued.pending.length === 0 && !needsToken())) {
    return false;
  }
  const compiler = (getTestBed() as unknown as OverrideTestBed)._compiler;
  // istanbul ignore if: View Engine
  if (queued.pending.length === 0 && !compiler) {
    beforeCompilation(configurePending);
  }
  queued.pending.push(configure);
  return true;
};

// Generated declarations and their owners retain aliases and pipe purity until the next generation.
const invalidateBindings = (type: Type<unknown>, override?: Override): void => {
  const { cacheDeclarations, global } = ngMocksUniverse;
  const buildConfig = global.get('builder:config')?.buildConfig;
  // Host overrides apply during generation. Inherited aliases change when
  // Angular recompiles the child. Reset clears both kinds of embedded bindings.
  const affected = [type];
  if (!override || overrides.get(type)!.some(entry => changes(entry, 'hostDirectives'))) {
    const declarations = new Set(cacheDeclarations.keys());
    for (const [def] of buildConfig ?? []) {
      declarations.add(def);
    }
    for (const def of declarations) {
      if (Object.prototype.isPrototypeOf.call(type, def)) {
        affected.push(def);
      }
    }
  }
  // The builder already accounts for the exact override it applies to TestBed.
  if (!override || testBed.ngMocksOverrides?.get(type)?.override !== override) {
    for (const def of affected) {
      if (buildConfig?.has(def)) {
        invalidateBuild(def);
        break;
      }
    }
  }
  const removed = affected.filter(def => cacheDeclarations.delete(def));
  if (removed.length > 0) {
    const parents: unknown[] = [];
    for (const def of cacheDeclarations.keys()) {
      const dependencies = funcExtractDeps(def, new Set(), true, undefined, dep => cacheDeclarations.has(dep));
      if (removed.some(dependency => dependencies.has(dependency))) {
        parents.push(def);
      }
    }
    for (const parent of parents) {
      cacheDeclarations.delete(parent);
    }
  }
};

// The resolver applies pending overrides before compilation, including Angular's
// comparison of input records with transforms.
export const resolveTemplateOverride = (
  type: AnyType<unknown>,
  component: boolean,
  compiledOnly = false,
): Directive | null | undefined => {
  const compiler = (getTestBed() as unknown as OverrideTestBed)._compiler ?? {};
  const resolver = compiler.resolvers?.[component ? 'component' : 'directive'];
  const pending: ReadonlySet<unknown> | undefined = component ? compiler.pendingComponents : compiler.pendingDirectives;

  // TestBed retains the first definition while another override is still pending.
  return resolver?.overrides?.has(type) && (!compiledOnly || (!pending?.has(type) && compiler.initialNgDefs?.has(type)))
    ? resolver.resolve(type)
    : undefined;
};

const invalidateInheritedBindings = (type: Type<unknown>): void => {
  if (hasInheritedBindingOverrides(type)) {
    invalidateBindings(type);
  }
};

const installCompiler = (instance: OverrideTestBed): void => {
  const compiler = instance._compiler;
  if (!compiler?.compileTypesSync || compiler.compileTypesSync.ngMocksTemplateOverridesPatched) {
    return;
  }
  const apply = compiler.applyProviderOverrides;
  observeModuleProviders(compiler.platform?.injector);
  observeRootAliases();
  if (apply) {
    // Compilation can run twice. Wait for external templates and visit each declaration
    // just before TestBed applies provider overrides and clears its queues.
    coreDefineProperty(compiler, 'applyProviderOverrides', () => {
      for (const component of compiler.seenComponents ?? []) {
        observeFormDeclaration(component);
        observeAliases(component);
      }
      for (const directive of compiler.seenDirectives ?? []) {
        preserveFormControl(directive, compiler.initialNgDefs?.get(directive));
        observeFormDeclaration(directive);
        observeAliases(directive);
      }
      // Recompiling a direct standalone root replaces its definition without
      // adding the component to the testing module's declarations.
      for (const type of overrides.keys()) {
        observeAliases(type);
      }
      return apply.call(compiler);
    });
  }
  const original = compiler.compileTypesSync;
  const compile: CompileTypes = helperCreateClone(original, undefined, undefined, () => {
    if (queued.pending.length > 0) {
      configurePending();
    }
    // TestBed clears these queues when it replaces the compiled definitions.
    compiler.pendingComponents?.forEach(invalidateInheritedBindings);
    compiler.pendingDirectives?.forEach(invalidateInheritedBindings);
    const result = original.call(compiler);
    // Native overrides replace Ivy getters before scopes and fixtures use them.
    for (const alias of middleware.values()) {
      funcInheritDefinition(alias.useExisting, alias.provide);
    }

    return result;
  });
  coreDefineProperty(compile, 'ngMocksTemplateOverridesPatched', true);
  coreDefineProperty(compiler, 'compileTypesSync', compile, true);
};

const applyOverride = (instance: OverrideTestBed, method: OverrideKey, child: Middleware, override: Override): void => {
  const forwarded = { ...override };
  for (const operation of ['set', 'add', 'remove'] as const) {
    if (override[operation]) {
      forwarded[operation] = { ...override[operation] };
      // The wrapper already binds the middleware's generated selector.
      delete forwarded[operation]!.selector;
    }
  }
  if (forwarded.set && 'providers' in forwarded.set) {
    forwarded.set.providers = [...(forwarded.set.providers ?? []), child];
  }
  instance.ngMocksTemplateOverrides![method]!.call(instance, child.useExisting, forwarded);
};

// Follow TestBed's active overrides, including exclusions and overrides forwarded to generated modules.
export const createModuleResolver = () => {
  const bed = getTestBed() as unknown as OverrideTestBed;
  const resolver = bed._compiler?.resolvers?.module;
  const pending = new Map<Type<unknown>, Array<[string, MetadataOverride<NgModule>]>>();
  for (const [type, override] of bed._moduleOverrides ?? []) {
    const queue = pending.get(type) ?? [];
    queue.push(['overrideModule', override]);
    pending.set(type, queue);
  }
  return (type: Type<unknown>, metadata: NgModule) => {
    const queue = pending.get(type);
    return queue
      ? queuedModule(metadata, queue, 'values')
      : (resolver?.resolve(type) ?? getActiveModule(type, metadata));
  };
};

export const refreshProviderDefaults = (compiling = false) => {
  if (testBedDefaults.size === 0) {
    return;
  }
  // Follow the current imports from their roots. An override can remove the
  // only path to a provider or leave another path through a sibling.
  let deferred = false;
  const deferList = (list: unknown[], providers: boolean) => {
    if (providers) {
      for (const provider of flatten(list)) {
        if (forwardedProvider(provider)) {
          deferred = true;
          return true;
        }
      }
    }
    return false;
  };
  const supplied = new Set<AnyDeclaration<unknown>>();
  const visited = new Set<Type<unknown>>();
  const environmentModules = new Set<unknown>();
  const resolveModule = createModuleResolver();
  withMockResolver(() => {
    for (const source of templateDeclarations) {
      funcExtractDeps(source, supplied, 'module', visited, undefined, {
        environmentModules,
        deferList: compiling ? undefined : deferList,
        resolveModule,
        resolveComponent: getActiveComponent,
      });
    }
  });
  if (deferred) {
    beforeCompilation(() => refreshProviderDefaults(true));
    return;
  }
  for (const type of visited) {
    environmentModules.add(getSourceOfMock(type));
  }
  syncProviderDefaults(supplied, environmentModules);
};

export const replayPendingModules = (instance: OverrideTestBed) => {
  for (const source of getOverriddenModules()) {
    const apply = instance.ngMocksTemplateOverrides!.overrideModule!.bind(instance);
    replayModuleOverrides(source, overrides.get(source)!, templateDeclarations, apply);
  }
};

export const getRetainedModule = (type: Type<unknown>, metadata: NgModule) => {
  const queue = overrides.get(type);
  if (!queue) {
    return undefined;
  }
  // After an earlier configuration the resolver can contain generated recipes. Replay only the caller's overrides.
  const compiler = (getTestBed() as unknown as OverrideTestBed)._compiler;
  const previous = testBed.ngMocksOverrides?.has(type);
  // Dependency discovery and module generation share one resolution for this build.
  const entry = resolveModuleEntry(type);
  if (!entry.moduleOverride) {
    const resolver = compiler?.resolvers?.module;
    const resolved = previous && resolver ? queuedModule(metadata, queue, 'references') : resolver?.resolve(type);
    entry.moduleOverride = resolveModuleOverrides(metadata, queue, resolved ?? undefined);
  }
  const { original, added, active, replaceProviders } = entry.moduleOverride;
  // Removing the last mocked entry must also replace the earlier generated list.
  return {
    original: { ...active, providers: replaceProviders ? [] : original.providers },
    addedProviders: replaceProviders ? active.providers : added.providers,
    queue,
    active,
    restore: previous && Object.keys(added).length > 0,
    restoreImports: previous && !!added.imports,
  };
};

// Dependency discovery and provider fallbacks must follow the same TestBed overrides.
export const getActiveComponent = (type: Type<unknown>, metadata: Component): Component =>
  resolveTemplateOverride(type, true) ?? metadata;

export const getActiveModule = (type: Type<unknown>, metadata: NgModule) =>
  getRetainedModule(type, metadata)?.active ?? metadata;

export const installTemplateOverrides = (instance: OverrideTestBed): void => {
  if (!instance.ngMocksTemplateOverrides) {
    const original: NativeOverrides = {
      overrideComponent: instance.overrideComponent,
      overrideDirective: instance.overrideDirective,
      overridePipe: instance.overridePipe,
      overrideModule: instance.overrideModule,
    };
    coreDefineProperty(instance, 'ngMocksTemplateOverrides', original);
    const create = instance.createComponent;
    if (create) {
      // TestBed also accepts a standalone root without a testing module import.
      coreDefineProperty(
        instance,
        'createComponent',
        helperCreateClone(create, undefined, undefined, (...args: Parameters<TestBedStatic['createComponent']>) => {
          if (!templateDeclarations.has(args[0])) {
            observeAliases(args[0]);
          }
          return create.apply(instance, args);
        }),
      );
    }
    for (const method of ['overrideComponent', 'overrideDirective', 'overridePipe', 'overrideModule'] as const) {
      const delegate = original[method];
      if (!delegate) {
        continue;
      }
      coreDefineProperty(
        instance,
        method,
        helperCreateClone(delegate, undefined, undefined, (source: Type<unknown>, override: Override) => {
          const native = startNativeChange();
          const history = overrides.get(source) ?? [];
          const { result, internal } =
            method === 'overrideModule'
              ? withMockResolver(() =>
                  applyModuleOverride(
                    source,
                    override,
                    overrides,
                    templateDeclarations,
                    original.overrideModule!.bind(instance),
                  ),
                )
              : { result: delegate.call(instance, source, override), internal: false };
          if (internal) {
            return result;
          }
          const entry: OverrideRecord = [method, override];
          history.push(entry);
          overrides.set(source, history);
          if (testBed.ngMocksOverrides?.get(source)?.override === override) {
            entry.generated = true;
          } else {
            recordNativeOverride(native, () => instance[method]!(source, override));
            if (method !== 'overrideModule' && changesDependencies(entry)) {
              invalidateBuild(source);
            }
          }
          const moduleChange =
            changes(entry, 'imports') ||
            (method === 'overrideModule' && (changes(entry, 'providers') || changes(entry, 'exports')));
          if (
            moduleChange ||
            changes(entry, 'declarations') ||
            changes(entry, 'providers') ||
            changes(entry, 'viewProviders') ||
            changes(entry, 'hostDirectives')
          ) {
            for (const refresh of pendingImports) {
              refresh(source);
            }
          }
          if (moduleChange) {
            refreshProviderDefaults();
          }
          if (changesBindings(entry)) {
            invalidateBindings(source, override);
          }
          if (
            (method === 'overridePipe' && changes(entry, 'name')) ||
            (method === 'overrideModule' && changes(entry, 'exports'))
          ) {
            refreshPipeWrappers(instance);
          }
          installCompiler(instance);
          const child = middleware.get(source);
          if (child) {
            applyOverride(instance, method, child, override);
          }

          return result;
        }),
        true,
      );
    }
  }
  installCompiler(instance);
};

export const rememberTemplateOverrides = (alias: Middleware): void => {
  const instance = getTestBed();
  installTemplateOverrides(instance);
  middleware.set(alias.provide, alias);
  for (const [method, override] of overrides.get(alias.provide) ?? []) {
    applyOverride(instance, method, alias, override);
  }
};

export const resetTemplateOverrides = (): void => {
  resetModuleProviders();
  resetAliases();
  // A test can inject directly without configuring the new TestBed first.
  installCompiler(getTestBed());
  resetFormDeclarations();
  for (const [source, queue] of overrides) {
    if (queue[0][0] === 'overrideModule') {
      invalidateModule(source);
    } else if (queue.some(changesDependencies)) {
      invalidateBuild(source);
    }
    if (hasBindingOverrides(source)) {
      invalidateBindings(source);
    }
  }
  queued.pending.length = 0;
  overrides.clear();
  for (const refresh of pendingImports) {
    refresh();
  }
  pendingImports.clear();
  generatedLists.clear();
  appliedModuleOverrides.clear();
  middleware.clear();
  templateDeclarations.clear();
  registered.mocks = undefined;
  registered.scope = undefined;
  ngMocksUniverse.config.delete('ngMocksFixtureCaches');
  resetReplacementTemplates();
  resetPipeWrappers();
};
