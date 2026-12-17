import { Component, Directive, ExistingProvider, NgModule, Pipe } from '@angular/core';
import { getTestBed, MetadataOverride, TestBed, TestBedStatic } from '@angular/core/testing';

import { generatePipeTemplate } from '../mock-render/func.generate-template';
import funcInheritDefinition from '../mock-render/func.inherit-definition';
import helperCreateClone from '../mock-service/helper.create-clone';

import coreDefineProperty from './core.define-property';
import { flatten } from './core.helpers';
import coreReflectModuleResolve from './core.reflect.module-resolve';
import { AnyType, DirectiveIo, Type } from './core.types';
import { funcExtractDeps } from './func.extract-deps';
import { readMockOf } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { observeFormDeclaration, rememberAccessorOverride, resetFormDeclarations } from './ng-mocks-form-declarations';
import { hasModuleRemoval, resolveModuleOverrides } from './ng-mocks-module-overrides';
import { observeAliases, resetAliases } from './ng-mocks-provider-aliases';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

type OverrideKey = 'overrideComponent' | 'overrideDirective' | 'overridePipe' | 'overrideModule';
type Override = MetadataOverride<Component & Pipe & NgModule>;
type OverrideRecord = [OverrideKey, Override];
type NativeOverrides = Pick<TestBedStatic, Exclude<OverrideKey, 'overrideModule'>> & {
  overrideModule?: TestBedStatic['overrideModule'];
};
type CompileTypes = (() => unknown) & { ngMocksTemplateOverridesPatched?: boolean };
type OverrideTestBed = NativeOverrides & {
  _compiler?: {
    applyProviderOverrides?: () => void;
    compileTypesSync?: CompileTypes;
    defCleanupOps?: Array<{ fieldName: string; object: { type: unknown } }>;
    getOverriddenProviders?: (providers: unknown) => unknown[];
    initialNgDefs?: Map<unknown, unknown>;
    ngMocksProviderLists?: WeakMap<unknown[], unknown[]>;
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
interface PipeWrappers {
  name: string;
  resolveName: (pipe: Type<unknown>) => string;
  wrappers: Set<Type<unknown>>;
}

// TestBed installs the override hooks once, even when both package entries create factories.
const { overrides, middleware, templateDeclarations, pipeWrappers } = getGlobalState('template:overrides', () => ({
  overrides: new Map<Type<unknown>, OverrideRecord[]>(),
  middleware: new Map<Type<unknown>, Middleware>(),
  templateDeclarations: new Set<Type<unknown>>(),
  pipeWrappers: new Map<Type<unknown>, PipeWrappers>(),
}));

export const getTemplateMiddleware = (type: Type<unknown>) => middleware.get(type)?.useExisting;

export const rememberTemplateDeclaration = (declaration: Type<unknown>): void => {
  templateDeclarations.add(declaration);
};

// Only the registered pipe receives its TestBed overrides. Follow public re-exports through the module graph.
export const getRenderPipe = (source: Type<unknown>): Type<unknown> => {
  const queue = [...templateDeclarations];
  const visited = new Set<Type<unknown>>();
  for (let index = 0; index < queue.length; index += 1) {
    const declaration = queue[index];
    if (readMockOf(declaration) === source) {
      return declaration;
    }
    if (isNgDef(declaration, 'm') && !visited.has(declaration)) {
      visited.add(declaration);
      for (const item of flatten(coreReflectModuleResolve(declaration).exports ?? [])) {
        queue.push(funcGetType(item));
      }
    }
  }
  return source;
};

export const getPipeWrappers = (pipe: Type<unknown>, resolveName: PipeWrappers['resolveName']): Set<Type<unknown>> => {
  let entry = pipeWrappers.get(pipe);
  if (!entry) {
    entry = { name: resolveName(pipe), resolveName, wrappers: new Set() };
    pipeWrappers.set(pipe, entry);
  }
  return entry.wrappers;
};

// A later declaration or import can select a different pipe after TestBed has queued a rename.
// View Engine compiles every registered wrapper, including unused factories.
export const refreshPipeWrappers = (instance: OverrideTestBed): void => {
  for (const [pipe, entry] of pipeWrappers) {
    const name = entry.resolveName(pipe);
    if (name && name !== entry.name) {
      const template = generatePipeTemplate(name);
      for (const wrapper of entry.wrappers) {
        instance.ngMocksTemplateOverrides!.overrideComponent.call(instance, wrapper, { set: { template } });
      }
      entry.name = name;
    }
  }
};

const changes = ([, { set, add, remove }]: OverrideRecord, key: keyof Directive | 'name'): boolean =>
  [set, add, remove].some(change => !!change && key in change);

const changesAliases = (entry: OverrideRecord): boolean => changes(entry, 'inputs') || changes(entry, 'outputs');

const changesBindings = (entry: OverrideRecord): boolean =>
  entry[0] === 'overridePipe'
    ? changes(entry, 'name')
    : changesAliases(entry) || changes(entry, 'hostDirectives') || changes(entry, 'selector');

export const hasBindingOverrides = (type: Type<unknown>): boolean => !!overrides.get(type)?.some(changesBindings);

// A child can retain an earlier alias when TestBed recompiles only its base.
// The child's compiled input map determines which of these bindings is active.
export const getInputOverrides = (type: Type<unknown>): DirectiveIo[] => {
  const inputs: DirectiveIo[] = [];
  for (const [, { set, add }] of overrides.get(type) ?? []) {
    inputs.push(...(set?.inputs ?? []), ...(add?.inputs ?? []));
  }

  return inputs;
};

export const hasInheritedBindingOverrides = (type: Type<unknown>): boolean => {
  if (overrides.size === 0) {
    return false;
  }
  for (
    let base = Object.getPrototypeOf(type);
    base && base !== Function.prototype;
    base = Object.getPrototypeOf(base)
  ) {
    if (hasBindingOverrides(base)) {
      return true;
    }
  }
  return false;
};

// Generated declarations and their owners embed aliases until the next generation.
const invalidateBindings = (type: Type<unknown>, override?: Override): void => {
  const { cacheDeclarations, global } = ngMocksUniverse;
  const testBed: typeof TestBed & { ngMocksOverrides?: Map<Type<unknown>, { override: Override }> } = TestBed;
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
  if (
    affected.some(def => buildConfig?.has(def)) &&
    (!override || testBed.ngMocksOverrides?.get(type)?.override !== override)
  ) {
    global.delete('builder:config');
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
  const testBed = getTestBed() as unknown as OverrideTestBed;
  const compiler = testBed._compiler ?? {};
  const resolver = compiler.resolvers?.[component ? 'component' : 'directive'];
  const pending: ReadonlySet<unknown> | undefined = component ? compiler.pendingComponents : compiler.pendingDirectives;

  // TestBed retains the first definition while another override is still pending.
  return resolver?.overrides?.has(type) && (!compiledOnly || (!pending?.has(type) && compiler.initialNgDefs?.has(type)))
    ? resolver.resolve(type)
    : undefined;
};

// TestBed replaces non-array metadata on set and add. It compares the complete value on remove.
export const resolveQueuedValue = <K extends 'selector' | 'name' | 'host'>(
  type: Type<unknown>,
  key: K,
  original: Partial<Component & Pipe>[K],
) => {
  let value = original;
  for (const [, { set, add, remove }] of overrides.get(type) ?? []) {
    const change = set ?? add;
    if (change && key in change) {
      value = change[key];
    } else if (remove && key in remove && JSON.stringify(remove[key]) === JSON.stringify(value)) {
      value = undefined;
    }
  }
  return value;
};

export const resolveQueuedBindings = (
  type: Type<unknown>,
  key: 'inputs' | 'outputs',
  original: DirectiveIo[],
): DirectiveIo[] => {
  let result = original;
  const queue = overrides.get(type)!;
  for (let index = 0; index < queue.length; index += 1) {
    const override = queue[index][1];
    const remove: DirectiveIo[] | undefined = override.remove?.[key];
    const add = override.add?.[key];
    if (override.set && key in override.set) {
      result = override.set[key] ?? [];
    }
    if (remove) {
      result = result.filter(binding => remove.indexOf(binding) === -1);
    }
    if (add) {
      result = [...result, ...add];
    }
  }

  return result;
};

const invalidateInheritedBindings = (type: Type<unknown>): void => {
  if (hasInheritedBindingOverrides(type)) {
    invalidateBindings(type);
  }
};

export const resolveProviderOverrides = (
  owner: unknown,
  field: 'providersResolver' | 'viewProvidersResolver',
  providers: unknown[],
): unknown[] => {
  const compiler = (getTestBed() as unknown as OverrideTestBed)._compiler;
  const resolved = compiler && compiler.ngMocksProviderLists?.get(providers);
  if (resolved && compiler.defCleanupOps) {
    // Two declarations or both visibility scopes can share a list. Only use it where TestBed patched the resolver.
    for (const { fieldName, object } of compiler.defCleanupOps) {
      if (fieldName === field && object.type === owner) {
        return resolved;
      }
    }
  }
  return providers;
};

const installCompiler = (instance: OverrideTestBed): void => {
  const compiler = instance._compiler;
  if (!compiler?.compileTypesSync || compiler.compileTypesSync.ngMocksTemplateOverridesPatched) {
    return;
  }
  const resolve = compiler.getOverriddenProviders;
  if (resolve) {
    // TestBed moves overrides before Ivy resolves forwarded keys. Preserve the actual order without rereading getters.
    coreDefineProperty(compiler, 'getOverriddenProviders', (providers: unknown) => {
      const result = resolve.call(compiler, providers);
      if (Array.isArray(providers) && result.length > 0) {
        compiler.ngMocksProviderLists ??= new WeakMap();
        compiler.ngMocksProviderLists.set(providers, result);
      }
      return result;
    });
  }
  const apply = compiler.applyProviderOverrides;
  if (apply) {
    // Compilation can run twice. Wait for external templates and visit each declaration
    // just before TestBed applies provider overrides and clears its queues.
    coreDefineProperty(compiler, 'applyProviderOverrides', () => {
      for (const component of compiler.seenComponents ?? []) {
        observeFormDeclaration(component);
        observeAliases(component);
      }
      for (const directive of compiler.seenDirectives ?? []) {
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

export const getRetainedModule = (type: Type<unknown>, metadata: NgModule) => {
  const queue = overrides.get(type);
  if (!queue) {
    return undefined;
  }
  // After an earlier configuration the resolver can contain generated recipes. Replay only the caller's overrides.
  const testBed: typeof TestBed & { ngMocksOverrides?: Map<Type<unknown>, unknown> } = TestBed;
  const compiler = (getTestBed() as unknown as OverrideTestBed)._compiler;
  const previous = testBed.ngMocksOverrides?.has(type);
  const resolved = previous ? undefined : compiler?.resolvers?.module?.resolve(type);
  const { original, added } = resolveModuleOverrides(metadata, queue, resolved ?? undefined);
  // Removing the last mocked entry must also replace the earlier generated list.
  return { original, added, restore: previous && !!(added.providers || added.imports) };
};

// Let TestBed reapply only the replaced fields that have no resolved removals.
const restoreModuleOverrides = (
  instance: OverrideTestBed,
  type: Type<unknown>,
  fields: Record<string, unknown>,
): void => {
  const queue = overrides.get(type) ?? [];
  const kept = !readMockOf(type);
  for (const [, override] of queue) {
    const replay: MetadataOverride<Record<string, unknown>> = {};
    for (const operation of ['set', 'remove', 'add'] as const) {
      if (!override[operation]) {
        continue;
      }
      const change: Record<string, unknown> = { ...override[operation] };
      for (const key of Object.keys(change)) {
        if (!(key in fields) || (kept && (key === 'providers' || key === 'imports') && hasModuleRemoval(queue, key))) {
          delete change[key];
        }
      }
      replay[operation] = change;
    }
    instance.ngMocksTemplateOverrides!.overrideModule!.call(instance, type, replay);
  }
};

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
          const result = delegate.call(instance, source, override);
          if (method === 'overrideComponent' || method === 'overrideDirective') {
            const providers = override.set?.providers ?? override.add?.providers;
            if (providers) {
              rememberAccessorOverride(source, providers);
            }
          }
          const testBed: typeof TestBed & { ngMocksOverrides?: Map<Type<unknown>, { override: Override }> } = TestBed;
          if (method === 'overrideModule' && testBed.ngMocksOverrides?.get(source)?.override === override) {
            restoreModuleOverrides(instance, source, override.set!);
            return result;
          }
          if (
            method === 'overrideModule' &&
            ngMocksUniverse.global.get('builder:config')?.buildConfig?.get(source)?.__ngMocksKeepModule
          ) {
            ngMocksUniverse.global.delete('builder:config');
          }
          const history = overrides.get(source) ?? [];
          const entry: OverrideRecord = [method, override];
          history.push(entry);
          overrides.set(source, history);
          if (changesBindings(entry)) {
            invalidateBindings(source, override);
            if (method === 'overridePipe') {
              refreshPipeWrappers(instance);
            }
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
  resetAliases();
  resetFormDeclarations();
  for (const source of overrides.keys()) {
    if (hasBindingOverrides(source)) {
      invalidateBindings(source);
    }
  }
  overrides.clear();
  middleware.clear();
  templateDeclarations.clear();
  pipeWrappers.clear();
};
