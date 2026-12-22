import { forwardRef, Provider } from '@angular/core';
import { getTestBed, TestModuleMetadata } from '@angular/core/testing';

import extractProperties from '../mock-service/helper.extract-properties-from-prototype';
import helperUseFactory from '../mock-service/helper.use-factory';

import { flatten, getTestBedImports, getTestBedProviders } from './core.helpers';
import coreReflectProvidedIn from './core.reflect.provided-in';
import { collectEnvironmentModules } from './func.extract-deps';
import funcExtractForwardRef, { isForwardReference } from './func.extract-forward-ref';
import { getModuleProviders, resolveModuleEntry } from './func.resolve-module-entry';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';
import applyViewEngineAliases from './ng-mocks-view-engine-aliases';

// A keep or exclusion can have no provider. An imported provider can disappear after a TestBed override.
interface BuilderDefaults {
  explicit: ReadonlyMap<unknown, unknown>;
  omittedMulti: ReadonlySet<unknown>;
  providers?: ReadonlySet<object>;
}

export const builderDefaults = getGlobalState('builder:defaults', () => new WeakMap<object, BuilderDefaults>());

// A configuration getter can depend on private fields of the original instance.
export const withMetadata = (moduleDef: TestModuleMetadata, updates: TestModuleMetadata): TestModuleMetadata => {
  const prototype = Object.getPrototypeOf(moduleDef);
  const copy = { ...moduleDef, ...updates };
  if (prototype !== Object.prototype) {
    for (const key of extractProperties(prototype)) {
      if (!(key in copy)) {
        Object.defineProperty(copy, key, { get: () => moduleDef[key as keyof TestModuleMetadata] });
      }
    }
  }
  // Angular can also read non-enumerable fields on the supplied metadata.
  return Object.setPrototypeOf(copy, moduleDef);
};

export const extractBuilderDefaults = (
  moduleDef: TestModuleMetadata,
  defaults: ReadonlySet<object> | undefined,
  fallbacks: Provider[],
) => {
  if (!defaults) {
    return moduleDef;
  }
  const providers: Provider[] = [];
  for (const provider of flatten(moduleDef.providers!)) {
    if (defaults.has(provider)) {
      fallbacks.push(provider);
    } else {
      providers.push(provider);
    }
  }
  return withMetadata(moduleDef, { providers });
};

// Angular retains nested provider lists across configureTestingModule calls.
// Each global mock owns one list. A direct registration needs no fallback.
type DefaultProvider = { provider: Provider; group: Provider[] };
export const testBedDefaults = getGlobalState(
  'test-bed:defaults',
  () => new Map<unknown, DefaultProvider | undefined>(),
);
export const rememberTestBedProvider = (token: unknown) => {
  const pending = testBedDefaults.get(token);
  if (pending) {
    pending.group.length = 0;
  }
  if (pending || ngMocksUniverse.getDefaults().get(token)?.[0] === 'mock') {
    testBedDefaults.set(token, undefined);
  }
};

export const getToken = (provider: unknown) => {
  if (!provider || typeof provider !== 'object') {
    return provider;
  }
  return (provider as { provide?: unknown }).provide;
};

const deferred = getGlobalState<{
  restore?: () => void;
  pending: Array<() => void>;
  after: Array<(type: unknown) => void>;
}>('test-bed:recipes', () => ({
  pending: [],
  after: [],
}));
const environmentTokens = getGlobalState('test-bed:environment', () => new Set<unknown>());
const forwardedTokens = getGlobalState('test-bed:forwarded', () => new Set<unknown>());
export const omittedMulti = getGlobalState('test-bed:omittedMulti', () => new Set<unknown>());
export const automaticRoots = getGlobalState(
  'inject:automatic',
  () => new WeakMap<object, 'root' | 'multi' | 'initializer'>(),
);

export const createMultiFallback = (token: unknown) => {
  const provider = helperUseFactory(token, () => []);
  automaticRoots.set(provider, 'multi');
  return provider;
};

export const resetProviderDefaults = () => {
  deferred.restore?.();
  deferred.pending.length = 0;
  deferred.after.length = 0;
  environmentTokens.clear();
  forwardedTokens.clear();
  omittedMulti.clear();
  testBedDefaults.clear();
};

const rememberRegistration = (token: unknown) => {
  if (isForwardReference(token)) {
    if (!forwardedTokens.has(token)) {
      forwardedTokens.add(token);
      beforeCompilation(() => rememberTestBedProvider(resolveModuleEntry(token).token));
    }
  } else {
    rememberTestBedProvider(token);
  }
};

export const beforeCompilation = (callback: (type?: unknown) => void, phase: 'pending' | 'after' = 'pending') => {
  deferred[phase].push(callback);
  if (deferred.restore) {
    return;
  }
  const bed = getTestBed() as { _compiler?: { compileTestModule?: () => unknown } };
  const compiler = bed._compiler;
  const ivy = compiler?.compileTestModule;
  const target = (ivy ? compiler : bed) as Record<string, () => unknown>;
  const key = ivy ? 'compileTestModule' : '_createCompilerAndModule';
  const compile = target[key];
  deferred.restore = () => {
    target[key] = compile;
    deferred.restore = undefined;
  };
  target[key] = () => {
    deferred.restore!();
    for (const resolve of deferred.pending.splice(0)) {
      resolve();
    }
    const result = compile.call(target);
    for (const resolve of deferred.after.splice(0)) {
      resolve(result);
    }
    return result;
  };
};

// A forwardRef around a whole recipe can hide a multi registration. It can
// also refer to a class declared after configureTestingModule returns.
const deferRecipes = (providers: Provider[]) => {
  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    if (isForwardReference(provider)) {
      // Share this first resolution with Angular. Keep later reads independent.
      let first: Provider | undefined;
      beforeCompilation(() => {
        first = funcExtractForwardRef(provider);
        rememberTestBedProvider(resolveModuleEntry(first).token);
      });
      providers[index] = forwardRef(() => {
        const recipe = first;
        first = undefined;
        return recipe ?? provider();
      });
    }
  }
};

// A queued override can add a provider and later remove it again.
export const syncProviderDefaults = (supplied: ReadonlySet<unknown>, modules: ReadonlySet<unknown>) => {
  for (const [token, pending] of testBedDefaults) {
    if (pending) {
      pending.group.length = 0;
      const owner = funcExtractForwardRef(coreReflectProvidedIn(token));
      if (!supplied.has(token) && (typeof owner !== 'function' || modules.has(owner) || environmentTokens.has(owner))) {
        pending.group.push(pending.provider);
      }
    }
  }
};

// Earlier TestBed calls can predate a global mock. Wrappers also supply
// their own providers when appended to a builder's imports.
const rememberRegistrations = (moduleDef: TestModuleMetadata) => {
  for (const entry of flatten([getTestBedImports(), moduleDef.imports ?? []])) {
    const wrapper = resolveModuleEntry(entry);
    if (wrapper.wrapper) {
      const providers = flatten(getModuleProviders(wrapper) ?? []);
      collectEnvironmentModules(providers, environmentTokens);
      for (const provider of providers) {
        rememberRegistration(getToken(provider));
      }
    }
  }
  for (const provider of flatten(getTestBedProviders())) {
    const token = getToken(provider);
    if (!isForwardReference(provider) && testBedDefaults.get(token)?.provider !== provider) {
      rememberRegistration(token);
    }
  }
};

// The builder can finish before a test adds a provider, import or module override.
const rememberMulti = (request: BuilderDefaults) => {
  const first = omittedMulti.size === 0;
  for (const token of request.omittedMulti) {
    if (!request.explicit.has(token)) {
      omittedMulti.add(token);
    }
  }
  if (first && omittedMulti.size > 0 && '_createCompilerAndModule' in getTestBed()) {
    beforeCompilation(type => applyViewEngineAliases(type, omittedMulti, createMultiFallback), 'after');
  }
};

export const applyProviderDefaults = (
  moduleDef: TestModuleMetadata,
  fallbacks: Provider[],
  request?: BuilderDefaults,
) => {
  if (request?.omittedMulti.size) {
    rememberMulti(request);
  }
  const providers = flatten<Provider>(moduleDef.providers ?? []);
  collectEnvironmentModules(providers, environmentTokens);
  const forwarded = providers.some(isForwardReference);
  if (!forwarded && fallbacks.length === 0 && testBedDefaults.size === 0) {
    return moduleDef;
  }
  if (forwarded) {
    deferRecipes(providers);
  }
  // Register pending defaults first so explicit recipes can cancel local mocks, too.
  const added: Provider[] = [];
  for (const provider of fallbacks) {
    const token = getToken(provider);
    if (!testBedDefaults.has(token)) {
      const group = [provider];
      testBedDefaults.set(token, { provider, group });
      added.push(group);
    }
  }
  for (const provider of providers) {
    if (!isForwardReference(provider)) {
      rememberRegistration(getToken(provider));
    }
  }
  if (fallbacks.length > 0) {
    rememberRegistrations(moduleDef);
  }
  return added.length > 0 || forwarded
    ? withMetadata(moduleDef, { providers: [...added, ...(forwarded ? providers : (moduleDef.providers ?? []))] })
    : moduleDef;
};
