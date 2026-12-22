import { DOCUMENT } from '@angular/common';
import { InjectionToken, Injector } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import type { RootDependencyPolicies } from '../mock-builder/promise/get-root-dependency-policies';
import helperUseFactory from '../mock-service/helper.use-factory';

import coreDefineProperty from './core.define-property';
import coreReflectProvidedIn, { getInjectableDefinition } from './core.reflect.provided-in';
import funcExtractForwardRef from './func.extract-forward-ref';
import { isNeverMockProvider, protectEffectDependency } from './func.is-never-mock-provider';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import { isServiceProvider } from './func.resolve-module-entry';
import { getProviderRecipeKey, originalProvider } from './func.resolve-provider';
import { getRegisteredProviders } from './ng-mocks-module-providers';
import { getOriginalProvider, getStaticAliasTarget } from './ng-mocks-provider-aliases';
import {
  Construction,
  createDeclarationScope,
  DeclarationScope,
  installDeclaration,
  resetDeclarationView,
  runInDeclarationScope,
} from './ng-mocks-runtime-inject-scope';
import { automaticRoots, testBedDefaults } from './ng-mocks-test-bed-providers';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

interface Alias {
  useExisting: unknown;
}

interface RuntimeInjectConfig {
  aliases: Map<unknown, Alias>;
  aliasTargets: Set<unknown>;
  realTokens: Map<unknown, InjectionToken<unknown>>;
  sources: Set<Set<unknown>>;
  scope: DeclarationScope;
  declarations: Set<unknown>;
  mockRoots: boolean;
  policies: RootDependencyPolicies['declarations'];
  injector: any;
  keptDeclarations: Set<unknown>;
  keptProviders: Set<unknown>;
  moduleServices: Set<unknown>;
  multiTokens: Map<unknown, unknown>;
  omittedMulti: Set<unknown>;
  mocks: Map<any, any>;
  scopedMocks: Map<any, any>;
  overrides: Map<unknown, unknown>;
  restore: () => void;
  touches: Set<any>;
}

// The entry that installed the TestBed reset hook must restore all active injectors.
const installed = getGlobalState('inject:runtime', () => new Map<Injector, RuntimeInjectConfig>());

const shouldMock = (provide: any, config: RuntimeInjectConfig, { policy, published }: Construction): boolean => {
  const multi = config.omittedMulti.has(provide);
  if (
    published?.has(provide) ||
    config.touches.has(provide) ||
    (multi && getRegisteredProviders(config.injector)?.has(provide)) ||
    provide === DOCUMENT ||
    (!multi && typeof provide !== 'function' && !((config.mockRoots || policy) && isNgInjectionToken(provide)))
  ) {
    return false;
  }

  const resolution = ngMocksUniverse.getResolution(provide);
  if (resolution === 'keep' || resolution === 'exclude' || (!multi && policy === 'keep' && resolution !== 'mock')) {
    return false;
  }

  if (resolution !== 'mock' && isNeverMockProvider(provide)) {
    return false;
  }

  return multi || coreReflectProvidedIn(provide) === 'root';
};

const getMock = (provide: any, config: RuntimeInjectConfig, owner: Construction, original: Injector['get']): any => {
  const multi = config.omittedMulti.has(provide);
  const scoped =
    !multi && owner.policy === 'mock' && !config.mockRoots && ngMocksUniverse.getResolution(provide) !== 'mock';
  const cache = scoped ? config.scopedMocks : config.mocks;
  if (!cache.has(provide)) {
    const provider =
      typeof provide === 'function'
        ? helperUseFactory(provide)
        : helperUseFactory(provide, () => (multi ? [] : undefined));
    const create = () => provider.useFactory(config.injector);
    const instance = config.scopedMocks.has(provide)
      ? config.scopedMocks.get(provide)
      : config.injector.runInContext
        ? config.injector.runInContext(create)
        : create();
    // Hydrating the instance through Angular registers its destroy hook exactly once, including useExisting aliases.
    if (typeof instance?.ngOnDestroy === 'function') {
      original.call(
        config.injector,
        new InjectionToken('ng-mocks runtime mock', { providedIn: 'any', factory: () => instance }),
      );
    }
    cache.set(provide, instance);
  }

  return cache.get(provide);
};

// Ivy selects a value or a factory before an alias. Leave framework aliases to Angular.
const getAlias = (provider: object, token: unknown) => {
  if (typeof provider !== 'object' || !('useExisting' in provider) || isNeverMockProvider(token)) {
    return undefined;
  }
  const registered = getOriginalProvider(provider) ?? { provider, recipe: getProviderRecipeKey(provider) };
  // Only a data property tells us the target before Angular resolves a lazy alias.
  return registered.recipe === 'useExisting'
    ? { provider, target: getStaticAliasTarget(registered.provider) }
    : undefined;
};

const collectRootProviders = (
  roots: Set<unknown>,
  injector: Injector & { records: Map<unknown, { multi?: object[] }> },
) => {
  const aliases = new Map<unknown, Alias>();
  const aliasTargets = new Set<unknown>();
  const moduleServices = new Set<unknown>();
  const multiTokens = new Map<unknown, unknown>();
  const realTokens = new Map<unknown, InjectionToken<unknown>>();
  // Angular records the aggregate before the individual recipes. Use the actual keys
  // so getters and forward references need not run again during injection.
  for (const [key, provider] of getRegisteredProviders(injector) ?? []) {
    const entries = injector.records.get(key)!.multi;
    if (entries) {
      for (const entry of entries) {
        multiTokens.set(entry, key);
      }
      continue;
    }
    const token = multiTokens.get(key) ?? key;
    roots.add(token);
    // TestBed can add a factory or class after the builder records its module services.
    const alias = getAlias(provider, token);
    if (isServiceProvider(provider, !!alias) && !isNeverMockProvider(token)) {
      moduleServices.add(token);
    }
    // A scoped keep can come from another builder. Only bypass an automatic
    // mock if it still wins after TestBed applies all explicit registrations.
    const definition = automaticRoots.get(provider) === 'root' && getInjectableDefinition(token);
    if (definition && definition.providedIn === 'root') {
      realTokens.set(
        token,
        new InjectionToken('ng-mocks real root dependency', { providedIn: 'any', factory: definition.factory }),
      );
    } else {
      realTokens.delete(token);
    }
    if (alias) {
      aliases.set(key, alias.provider);
      if (alias.target !== undefined) {
        aliasTargets.add(alias.target);
      }
    }
  }
  return { aliases, aliasTargets, moduleServices, multiTokens, realTokens };
};

const resolveRootAlias = (
  provide: unknown,
  alias: Alias,
  config: RuntimeInjectConfig,
  owner?: Construction,
): unknown => {
  // A shared alias can already contain the real service when a field discovers the mock.
  if (!owner && config.mocks.size === 0) {
    return provide;
  }
  const { aliases } = config;
  const seen = new Set([provide]);
  let target: unknown = funcExtractForwardRef(alias.useExisting);
  while (aliases.has(target)) {
    if (seen.has(target)) {
      return provide; // Angular reports circular aliases.
    }
    seen.add(target);
    target = funcExtractForwardRef(aliases.get(target)!.useExisting);
  }
  // Leave ordinary aliases and their injection flags to Angular.
  return (owner || config.mocks.has(target)) && coreReflectProvidedIn(target) === 'root' ? target : provide;
};

const getConstructionOwner = (
  config: RuntimeInjectConfig,
  direct: Construction | undefined,
  provide: unknown,
): Construction | undefined => {
  // A freshly created provider can share a constructor parameter or a root already requested by a field.
  if (direct || config.scope.factoryOwner?.parameters?.has(provide)) {
    const owner = direct ?? config.scope.factoryOwner!;
    // A later builder can change the policy without changing Angular's shared factory.
    if ((owner.node && !config.mockRoots) || (owner.declaration && !config.declarations.has(owner.declaration))) {
      // Strict builders keep undiscovered roots. A mocked module already registered this multi token.
      return config.omittedMulti.has(provide) ? {} : undefined;
    }
    if (owner.parameters) {
      return { ...owner, policy: config.policies.get(owner.declaration) };
    }
    return owner;
  }
  // A provider can run inside the component factory or on a later injector lookup.
  // Its module dependencies are independent of the caller's root policy.
  if ((config.scope.factoryOwner || config.scope.construction) && config.omittedMulti.has(provide)) {
    return {};
  }
  // Node providers use the test-wide policy. A direct lookup can also
  // select a known root, but an intermediate alias still belongs to Angular.
  const target = config.aliasTargets.has(provide) && !config.aliases.has(provide);
  return config.mockRoots && !config.scope.factoryOwner && (config.scope.construction || target) ? {} : undefined;
};

// SkipSelf uses bit 4 in Angular's numeric injector flags.
const isSkipSelf = (flags?: number | { skipSelf?: boolean }) =>
  typeof flags === 'number' ? (flags & 4) !== 0 : flags?.skipSelf;

// A direct injector request has no owner. Keep it distinct from the dependencies of a real module.
const keptFactory: Construction = {};
const getDirectOwner = (construction: Construction | undefined, provide: unknown) =>
  construction?.parameters && construction.request !== provide ? undefined : construction;

const isKeptDependency = (config: RuntimeInjectConfig, direct?: Construction) =>
  !config.mockRoots &&
  (direct ? config.keptDeclarations.has(direct.declaration) : config.scope.factoryOwner === keptFactory);

// Angular passes Optional as bit 8 or as an injection option.
const hasOptionalFallback = (config: RuntimeInjectConfig, token: unknown, flags?: number | { optional?: boolean }) =>
  config.omittedMulti.has(token) && (typeof flags === 'number' ? (flags & 8) !== 0 : flags?.optional);

// A declared factory dependency can install an empty array before a kept import asks Angular.
const getKeptMulti = (config: RuntimeInjectConfig, token: unknown, fallback: unknown, get: () => unknown) => {
  const provider = getRegisteredProviders(config.injector)?.get(token);
  if (provider && automaticRoots.get(provider) === 'multi') {
    return fallback === undefined || fallback === Injector.THROW_IF_NOT_FOUND ? null : fallback;
  }
  return get();
};

// A module can register the service instead of a builder factory.
// Only its omitted multi tokens need a fallback when root mocking is off.
const getFactoryOwner = (
  config: RuntimeInjectConfig,
  provide: unknown,
  token: unknown,
  direct?: Construction,
): Construction | undefined => {
  if (config.mockRoots || config.omittedMulti.size === 0) {
    return direct;
  }
  // Angular registers root services and token factories on their first request.
  if (!config.moduleServices.has(token) && coreReflectProvidedIn(provide) !== 'root') {
    return direct;
  }
  const registered = getRegisteredProviders(config.injector)?.get(provide);
  const provider = getOriginalProvider(registered)?.provider ?? registered;
  if (provider && config.keptProviders.has(originalProvider(provider))) {
    return keptFactory;
  }
  return direct ?? {};
};

// Explicit and global keeps can select a root factory before it has a provider record.
// A scoped keep also ends at the direct dependency. Its fields follow the test-wide policy.
const isModuleService = (config: RuntimeInjectConfig, token: unknown, provide: unknown, owner?: Construction) =>
  config.moduleServices.has(token) ||
  ((owner?.policy === 'keep' || ngMocksUniverse.getResolution(provide) === 'keep') &&
    coreReflectProvidedIn(provide) === 'root');

const installInjector = (config: RuntimeInjectConfig): (() => void) => {
  const injector = config.injector;
  const ownDescriptor = Object.getOwnPropertyDescriptor(injector, 'get');
  const original = injector.get;
  // A lazy alias must reuse a root already returned by this injector.
  // This is not a provider override for the fields of a declaration.
  const published = new Set<unknown>();

  coreDefineProperty(
    injector,
    'get',
    function (this: any, provide: any, ...args: any[]): any {
      const skipSelf = isSkipSelf(args[1]);
      const construction = config.scope.construction;
      const factoryOwner = config.scope.factoryOwner;
      const direct = getDirectOwner(construction, provide);
      const kept = isKeptDependency(config, direct);
      const owner = kept ? undefined : getConstructionOwner(config, direct, provide);
      // Angular injects a multi entry under its actual recipe. A forwardRef can return a new object on each read.
      const multi = config.multiTokens.has(provide);
      let serviceToken = multi ? config.multiTokens.get(provide) : provide;
      const alias = config.aliases.get(provide);
      if (!multi && !skipSelf && alias && !config.overrides.has(provide)) {
        provide = resolveRootAlias(provide, alias, config, owner);
        // A supplied class still owns the policy for its injected fields.
        serviceToken = provide;
      }
      const usePolicy = !skipSelf && !config.overrides.has(provide);
      if (usePolicy && kept && hasOptionalFallback(config, provide, args[1])) {
        return getKeptMulti(config, provide, args[0], () => original.call(this, provide, ...args));
      }
      if (usePolicy && owner?.policy !== 'keep' && config.mocks.has(provide)) {
        return config.mocks.get(provide);
      }
      // TestBed can request a late alias before any declaration. Its target
      // and the entries in a multi array follow the injector's own policy.
      const sharedAlias = usePolicy && alias && (multi || !owner);
      const service =
        !skipSelf &&
        config.mockRoots &&
        (sharedAlias || isModuleService(config, serviceToken, provide, usePolicy ? owner : undefined));
      // An overridden factory still requests dependencies of its own.
      const nextOwner =
        skipSelf || sharedAlias
          ? undefined
          : getFactoryOwner(config, provide, serviceToken, usePolicy && !kept ? direct : undefined);
      if (!construction && !factoryOwner && !service && !owner && !nextOwner) {
        const value = original.call(this, provide, ...args);
        if (usePolicy && config.mockRoots) {
          published.add(provide);
        }
        return value;
      }

      const inherited = sharedAlias && !factoryOwner?.parameters ? factoryOwner : undefined;
      config.scope.construction = service ? { published: sharedAlias ? published : undefined } : inherited;
      config.scope.factoryOwner = nextOwner;
      try {
        if (usePolicy && owner?.parameters) {
          owner.parameters.add(provide);
        }
        if (usePolicy && owner && shouldMock(provide, config, owner)) {
          return getMock(provide, config, owner, original);
        }
        const realToken = usePolicy && owner?.policy === 'keep' && config.realTokens.get(provide);
        return original.call(this, realToken || provide, ...args);
      } finally {
        config.scope.factoryOwner = factoryOwner;
        config.scope.construction = construction;
      }
    },
    true,
  );

  return () => {
    if (ownDescriptor) {
      Object.defineProperty(injector, 'get', ownDescriptor);
    } else {
      delete injector.get;
    }
  };
};

const getDeclarationScope = (declarations: Set<unknown>): DeclarationScope => {
  for (const previous of installed.values()) {
    if (previous.sources.has(declarations)) {
      return previous.scope;
    }
  }
  return createDeclarationScope();
};

export const installRuntimeInject = (
  injector: any,
  declarations: Set<any>,
  touches: Set<any>,
  {
    decisions,
    policies,
    candidates = [],
    keptDependencies,
    keptProviders,
    mockRoots = false,
    moduleServices = new Set<unknown>(),
    omittedMulti,
  }: {
    decisions?: unknown[];
    policies?: RootDependencyPolicies;
    candidates?: unknown[];
    keptDependencies?: ReadonlySet<unknown>;
    keptProviders?: ReadonlySet<unknown>;
    mockRoots?: boolean;
    moduleServices?: Set<unknown>;
    omittedMulti?: ReadonlySet<unknown>;
  } = {},
): void => {
  const active = installed.get(injector);
  if (active?.sources.has(declarations)) {
    return;
  }
  if (mockRoots || policies) {
    protectEffectDependency();
  }

  const scope = active?.scope ?? getDeclarationScope(declarations);
  const { compiler } = getTestBed() as unknown as {
    compiler: { providerOverridesByToken: Map<unknown, unknown> };
  };
  const roots = new Set(decisions ?? touches);
  // Reuse the testing injector's value, including any local override of a global mock.
  for (const token of testBedDefaults.keys()) {
    roots.add(token);
  }
  let restoreInjector: () => void;
  const config: RuntimeInjectConfig = active ?? {
    // TestBed can add aliases after the builder has made its keep and exclude decisions.
    ...collectRootProviders(roots, injector),
    sources: new Set(),
    keptDeclarations: new Set(),
    keptProviders: new Set(),
    omittedMulti: new Set(),
    scope,
    declarations: new Set(),
    mockRoots,
    policies: new Map(),
    injector,
    mocks: new Map(),
    scopedMocks: new Map(),
    // TestBed records explicit overrides before creating the environment injector.
    overrides: new Map(compiler.providerOverridesByToken),
    restore: () => {
      if (installed.delete(injector)) {
        scope.users -= 1;
        if (!scope.users) {
          while (scope.restorers.length > 0) {
            scope.restorers.pop()!();
          }
        }
        restoreInjector();
      }
    },
    touches: roots,
  };

  // Several builders can contribute declarations to a single testing module.
  config.sources.add(declarations);
  config.mockRoots ||= mockRoots;
  scope.observeNodeProviders ||= mockRoots || !!omittedMulti?.size;
  if (active) {
    for (const token of roots) {
      config.touches.add(token);
    }
  } else {
    scope.users += 1;
    installed.set(injector, config);
    restoreInjector = installInjector(config);
    injector.onDestroy(config.restore);
  }
  for (const service of moduleServices) {
    config.moduleServices.add(service);
  }
  for (const provider of keptProviders ?? []) {
    config.keptProviders.add(provider);
  }
  for (const token of omittedMulti ?? []) {
    config.omittedMulti.add(token);
  }
  if (policies) {
    for (const [declaration, policy] of policies.declarations) {
      config.policies.set(declaration, policy);
      scope.parameters.set(declaration, policies.constructorParameters.get(declaration)!);
    }
  }
  for (const candidate of candidates) {
    resetDeclarationView(candidate, scope);
    if (omittedMulti?.size && !declarations.has(candidate)) {
      if (keptDependencies?.has(candidate) && !config.declarations.has(candidate)) {
        config.keptDeclarations.add(candidate);
      }
      installDeclaration(candidate, scope);
    }
  }
  for (const declaration of declarations) {
    config.keptDeclarations.delete(declaration);
    config.declarations.add(declaration);
    installDeclaration(declaration, scope);
  }
};

export const runRuntimeInject = (injector: Injector, factory: () => any): any =>
  runInDeclarationScope(installed.get(injector)!.scope, factory);

export const resetRuntimeInject = (): void => {
  for (const config of installed.values()) {
    config.restore();
  }
};
