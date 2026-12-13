import { Component, Directive, ExistingProvider } from '@angular/core';
import { getTestBed, MetadataOverride, TestBed, TestBedStatic } from '@angular/core/testing';

import funcInheritDefinition from '../mock-render/func.inherit-definition';
import helperCreateClone from '../mock-service/helper.create-clone';

import coreDefineProperty from './core.define-property';
import { AnyType, DirectiveIo, Type } from './core.types';
import { funcExtractDeps } from './func.extract-deps';
import ngMocksUniverse from './ng-mocks-universe';

type OverrideKey = 'overrideComponent' | 'overrideDirective';
type Override = MetadataOverride<Component>;
type OverrideRecord = [OverrideKey, Override];
type NativeOverrides = Pick<TestBedStatic, OverrideKey>;
type CompileTypes = (() => unknown) & { ngMocksTemplateOverridesPatched?: boolean };
type OverrideTestBed = NativeOverrides & {
  _compiler?: { compileTypesSync?: CompileTypes } | null;
  ngMocksTemplateOverrides?: NativeOverrides;
};
type Middleware = ExistingProvider & { provide: Type<unknown>; useExisting: Type<unknown> };
interface OverrideResolver {
  overrides?: Map<unknown, unknown>;
  resolve(type: AnyType<unknown>): Directive | null;
}

const overrides = new Map<Type<unknown>, OverrideRecord[]>();
const middleware = new Map<Type<unknown>, Middleware>();

const changesBindings = ([, override]: OverrideRecord): boolean =>
  [override.set, override.add, override.remove].some(
    change => !!change && ('inputs' in change || 'outputs' in change || 'hostDirectives' in change),
  );

export const hasBindingOverrides = (type: Type<unknown>): boolean => !!overrides.get(type)?.some(changesBindings);

// Generated declarations and their owners embed aliases until the next generation.
const invalidateBindings = (type: Type<unknown>, override?: Override): void => {
  const { cacheDeclarations, global } = ngMocksUniverse;
  const testBed: typeof TestBed & { ngMocksOverrides?: Map<Type<unknown>, { override: Override }> } = TestBed;
  // The builder already accounts for the exact override it applies to TestBed.
  if (
    global.get('builder:config')?.buildConfig.has(type) &&
    (!override || testBed.ngMocksOverrides?.get(type)?.override !== override)
  ) {
    global.delete('builder:config');
  }
  if (cacheDeclarations.delete(type)) {
    const parents: unknown[] = [];
    for (const def of cacheDeclarations.keys()) {
      const dependencies = funcExtractDeps(def, new Set(), true, undefined, dep => cacheDeclarations.has(dep));
      if (dependencies.has(type)) {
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
  const testBed = getTestBed() as unknown as {
    _compiler?: {
      initialNgDefs?: Map<unknown, unknown>;
      resolvers?: Record<'component' | 'directive', OverrideResolver>;
    };
  };
  const compiler = testBed._compiler ?? {};
  const resolver = compiler.resolvers?.[component ? 'component' : 'directive'];

  // TestBed saves the original definition when it compiles a queued override.
  return resolver?.overrides?.has(type) && (!compiledOnly || compiler.initialNgDefs?.has(type))
    ? resolver.resolve(type)
    : undefined;
};

// View Engine queues string bindings without exposing a resolver.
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

const installCompiler = (instance: OverrideTestBed): void => {
  const compiler = instance._compiler;
  if (!compiler?.compileTypesSync || compiler.compileTypesSync.ngMocksTemplateOverridesPatched) {
    return;
  }
  const original = compiler.compileTypesSync;
  const compile: CompileTypes = helperCreateClone(original, undefined, undefined, () => {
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
  instance.ngMocksTemplateOverrides![method].call(instance, child.useExisting, forwarded);
};

export const installTemplateOverrides = (instance: OverrideTestBed): void => {
  if (!instance.ngMocksTemplateOverrides) {
    const original: NativeOverrides = {
      overrideComponent: instance.overrideComponent,
      overrideDirective: instance.overrideDirective,
    };
    coreDefineProperty(instance, 'ngMocksTemplateOverrides', original);
    for (const method of ['overrideComponent', 'overrideDirective'] as const) {
      coreDefineProperty(
        instance,
        method,
        helperCreateClone(original[method], undefined, undefined, (source: Type<unknown>, override: Override) => {
          const result = original[method].call(instance, source, override);
          const history = overrides.get(source) ?? [];
          const entry: OverrideRecord = [method, override];
          history.push(entry);
          overrides.set(source, history);
          if (changesBindings(entry)) {
            invalidateBindings(source, override);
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
  for (const source of overrides.keys()) {
    if (hasBindingOverrides(source)) {
      invalidateBindings(source);
    }
  }
  overrides.clear();
  middleware.clear();
};
