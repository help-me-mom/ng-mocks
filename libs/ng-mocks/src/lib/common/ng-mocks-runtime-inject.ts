import { DOCUMENT } from '@angular/common';
import { InjectionToken, Injector, Provider } from '@angular/core';
import * as angularCore from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import type { RootDependencyPolicies } from '../mock-builder/promise/get-root-dependency-policies';
import helperUseFactory from '../mock-service/helper.use-factory';

import coreDefineProperty from './core.define-property';
import { flatten } from './core.helpers';
import coreReflectProvidedIn, { getInjectableDefinition } from './core.reflect.provided-in';
import funcExtractForwardRef from './func.extract-forward-ref';
import funcGetType from './func.get-type';
import { isNeverMockProvider, protectEffectDependency } from './func.is-never-mock-provider';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import { isServiceProvider } from './func.resolve-module-entry';
import { observeFormDeclaration } from './ng-mocks-form-declarations';
import withDeclarationInjector, { getPendingFactories } from './ng-mocks-runtime-inject-declaration';
import { testBedDefaults } from './ng-mocks-test-bed-providers';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

interface RuntimeInjectConfig {
  aliases: Map<unknown, unknown>;
  realTokens: Map<unknown, InjectionToken<unknown>>;
  sources: Set<Set<unknown>>;
  declarations: Set<unknown>;
  nodeProviders: Set<object>;
  restorers: Array<() => void>;
  injector: any;
  mockRoots: boolean;
  moduleServices: Set<unknown>;
  mocks: Map<any, any>;
  scopedMocks: Map<any, any>;
  policies: Map<unknown, RootDependencyPolicies>;
  overrides: Map<unknown, unknown>;
  construction?: Construction;
  factoryOwner?: Construction;
  restoreDeclarations: () => void;
  restore: () => void;
  touches: Set<any>;
}

interface Construction {
  policy?: 'keep' | 'mock';
  parameters?: Set<unknown>;
  request?: unknown;
}

// The entry that installed the TestBed reset hook must restore all active injectors.
const installed = getGlobalState('inject:runtime', () => new Map<Injector, RuntimeInjectConfig>());
export const automaticRoots = getGlobalState('inject:automatic', () => new WeakMap<object, boolean>());

const shouldMock = (provide: any, config: RuntimeInjectConfig, policy?: 'keep' | 'mock'): boolean => {
  if (
    config.touches.has(provide) ||
    provide === DOCUMENT ||
    (typeof provide !== 'function' && !((config.mockRoots || policy) && isNgInjectionToken(provide)))
  ) {
    return false;
  }

  const resolution = ngMocksUniverse.getResolution(provide);
  if (resolution === 'keep' || resolution === 'exclude' || (policy === 'keep' && resolution !== 'mock')) {
    return false;
  }

  if (resolution !== 'mock' && isNeverMockProvider(provide)) {
    return false;
  }

  return coreReflectProvidedIn(provide) === 'root';
};

const getMock = (provide: any, config: RuntimeInjectConfig, owner: Construction, original: Injector['get']): any => {
  const scoped = owner.policy === 'mock' && !config.mockRoots && ngMocksUniverse.getResolution(provide) !== 'mock';
  const cache = scoped ? config.scopedMocks : config.mocks;
  if (!cache.has(provide)) {
    const provider = isNgInjectionToken(provide)
      ? helperUseFactory(provide, () => undefined)
      : helperUseFactory(provide);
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
const getAlias = (provider: Provider, token: unknown) =>
  provider &&
  typeof provider === 'object' &&
  'useExisting' in provider &&
  !('useValue' in provider) &&
  !('useFactory' in provider && provider.useFactory) &&
  !isNeverMockProvider(token)
    ? provider.useExisting
    : undefined;

const collectRootProviders = (testModuleType: unknown, roots: Set<unknown>) => {
  const aliases = new Map<unknown, unknown>();
  const moduleServices = new Set<unknown>();
  const realTokens = new Map<unknown, InjectionToken<unknown>>();
  // Angular returns recipes in registration order, including imported modules and TestBed overrides.
  for (const registration of flatten<Provider>((angularCore as any).importProvidersFrom(testModuleType))) {
    const provider: Provider = funcExtractForwardRef(registration);
    const token = funcGetType(provider);
    roots.add(token);
    // TestBed can add a factory or class after the builder records its module services.
    const alias = getAlias(provider, token);
    if (isServiceProvider(provider, !!alias) && !isNeverMockProvider(token)) {
      moduleServices.add(token);
    }
    // A scoped keep can come from another builder. Only bypass an automatic
    // mock if it still wins after TestBed applies all explicit registrations.
    const definition = automaticRoots.has(provider) && getInjectableDefinition(token);
    if (definition && definition.providedIn === 'root') {
      realTokens.set(
        token,
        new InjectionToken('ng-mocks real root dependency', { providedIn: 'any', factory: definition.factory }),
      );
    } else {
      realTokens.delete(token);
    }
    if (alias && !('multi' in provider && provider.multi)) {
      aliases.set(token, alias);
    } else {
      aliases.delete(token);
    }
  }
  return { aliases, moduleServices, realTokens };
};

const resolveRootAlias = (provide: unknown, alias: unknown, aliases: Map<unknown, unknown>): unknown => {
  const seen = new Set([provide]);
  let target = funcExtractForwardRef(alias);
  while (aliases.has(target)) {
    if (seen.has(target)) {
      return provide; // Angular reports circular aliases.
    }
    seen.add(target);
    target = funcExtractForwardRef(aliases.get(target));
  }
  // Leave ordinary aliases and their injection flags to Angular.
  return coreReflectProvidedIn(target) === 'root' ? target : provide;
};

const getConstructionOwner = (
  config: RuntimeInjectConfig,
  direct: Construction | undefined,
  provide: unknown,
): Construction | undefined => {
  // A freshly created provider can share a constructor parameter or a root already requested by a field.
  if (direct || config.factoryOwner?.parameters?.has(provide)) {
    return direct ?? config.factoryOwner;
  }
  // Node providers can request a root in a field initializer. They use the test-wide policy.
  return config.construction && !config.factoryOwner && config.mockRoots ? {} : undefined;
};

const installInjector = (config: RuntimeInjectConfig): (() => void) => {
  const injector = config.injector;
  const ownDescriptor = Object.getOwnPropertyDescriptor(injector, 'get');
  const original = injector.get;

  coreDefineProperty(
    injector,
    'get',
    function (this: any, provide: any, ...args: any[]): any {
      const flags = args[1];
      // SkipSelf uses bit 4 in Angular's numeric injector flags.
      const skipSelf = typeof flags === 'number' ? (flags & 4) !== 0 : flags?.skipSelf;
      const construction = config.construction;
      const factoryOwner = config.factoryOwner;
      const direct = construction?.policy && construction.request !== provide ? undefined : construction;
      let owner = getConstructionOwner(config, direct, provide);
      // Angular injects a multi entry under its actual recipe. A forwardRef can return a new object on each read.
      const multi = provide && typeof provide === 'object' && provide.multi === true;
      let serviceToken = multi ? funcGetType(provide) : provide;
      const alias = multi ? getAlias(provide, serviceToken) : config.aliases.get(provide);
      if (!skipSelf && alias && !config.overrides.has(provide)) {
        // A per-declaration choice cannot change a shared array in the module injector.
        if (!owner && multi && !factoryOwner?.policy) {
          owner = factoryOwner;
        }
        // A shared alias can already contain the real service when a field discovers the mock.
        const target = resolveRootAlias(provide, alias, config.aliases);
        if (target !== provide && (owner || config.mocks.has(target))) {
          provide = target;
          // A supplied class still owns the policy for its injected fields.
          serviceToken = target;
        }
      }
      const usePolicy = !skipSelf && !config.overrides.has(provide);
      if (usePolicy && owner?.policy !== 'keep' && config.mocks.has(provide)) {
        return config.mocks.get(provide);
      }
      // An override selects the factory itself. Its dependencies still use the test-wide policy.
      // A scoped keep ends at the direct dependency. Its fields follow the test-wide policy.
      const service =
        !skipSelf &&
        config.mockRoots &&
        (config.moduleServices.has(serviceToken) ||
          (usePolicy && owner?.policy === 'keep' && coreReflectProvidedIn(provide) === 'root'));
      if (!construction && !factoryOwner && !service) {
        return original.call(this, provide, ...args);
      }

      config.construction = service ? {} : undefined;
      config.factoryOwner = usePolicy ? direct : undefined;
      try {
        if (usePolicy && owner?.parameters) {
          owner.parameters.add(provide);
        }
        if (usePolicy && owner && shouldMock(provide, config, owner.policy)) {
          return getMock(provide, config, owner, original);
        }
        const realToken = usePolicy && owner?.policy === 'keep' && config.realTokens.get(provide);
        return original.call(this, realToken || provide, ...args);
      } finally {
        config.factoryOwner = factoryOwner;
        config.construction = construction;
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

// A component's providers can be created long after its own factory returns.
// Only the pending provider slots share the test-wide policy. Directives have their own settings.
const installNodeProviders = (config: RuntimeInjectConfig, ...[view, node]: Parameters<typeof getPendingFactories>) => {
  for (const entry of getPendingFactories(view, node, node.directiveStart)) {
    if (config.nodeProviders.has(entry)) {
      continue;
    }
    config.nodeProviders.add(entry);
    const original = entry.factory;
    entry.factory = function (this: unknown, ...args: unknown[]) {
      return runRuntimeInject(config.injector, () => original.apply(this, args));
    };
    config.restorers.push(() => {
      entry.factory = original;
    });
  }
};

const installDeclaration = (declaration: any, config: RuntimeInjectConfig, restorers: Array<() => void>): void => {
  const definition = declaration.ɵcmp ?? declaration.ɵdir ?? declaration.ɵpipe;
  // A TestBed flush replaces the injector. Its restoration must retain the
  // form listener observer even when the scope is first visited during rendering.
  if ('providersResolver' in definition) {
    observeFormDeclaration(declaration, definition, true);
  }
  const factoryDescriptor = Object.getOwnPropertyDescriptor(definition, 'factory') as PropertyDescriptor;
  // Compose with the active accessor factory when TestBed already installed one.
  const factory = factoryDescriptor.value ?? declaration.ɵfac;

  definition.factory = function (this: any, ...args: any[]): any {
    const previous = config.construction;
    const policies = config.policies.get(declaration);
    const policy = policies?.declarations.get(declaration);
    const owner: Construction = policy
      ? { policy, parameters: new Set(policies!.constructorParameters.get(declaration)) }
      : {};
    config.construction = owner;
    try {
      const create = () => factory.apply(this, args);
      const instance = policy
        ? withDeclarationInjector(create, (token, get) => {
            const previousFactoryOwner = config.factoryOwner;
            owner.request = token;
            owner.parameters!.add(token);
            config.factoryOwner = owner;
            try {
              return get();
            } finally {
              owner.request = undefined;
              config.factoryOwner = previousFactoryOwner;
            }
          })
        : create();
      if (config.mockRoots && definition.providersResolver) {
        installNodeProviders(config, ...(args.slice(-2) as Parameters<typeof getPendingFactories>));
      }
      return instance;
    } finally {
      config.construction = previous;
    }
  };

  restorers.push(() => {
    Object.defineProperty(definition, 'factory', factoryDescriptor);
  });
};

export const installRuntimeInject = (
  injector: any,
  declarations: Set<any>,
  touches: Set<any>,
  {
    decisions,
    policies,
    components = [],
    mockRoots = false,
    moduleServices = new Set<unknown>(),
  }: {
    decisions?: unknown[];
    policies?: RootDependencyPolicies;
    components?: unknown[];
    mockRoots?: boolean;
    moduleServices?: Set<unknown>;
  } = {},
): void => {
  const active = installed.get(injector);
  if (active?.sources.has(declarations)) {
    return;
  }
  if (mockRoots || policies) {
    protectEffectDependency();
  }

  // A flush can retain the previous injector. Transfer this module's shared
  // factories and views only when its replacement takes over.
  for (const previous of installed.values()) {
    if (previous.sources.has(declarations)) {
      previous.restoreDeclarations();
    }
  }

  const restorers: Array<() => void> = active?.restorers ?? [];
  const { compiler } = getTestBed() as unknown as {
    compiler: { testModuleType: unknown; providerOverridesByToken: Map<unknown, unknown> };
  };
  const roots = new Set(decisions ?? touches);
  // Reuse the testing injector's value, including any local override of a global mock.
  for (const token of testBedDefaults.keys()) {
    roots.add(token);
  }
  let restoreInjector: () => void;
  const config: RuntimeInjectConfig = active ?? {
    // TestBed can add aliases after the builder has made its keep and exclude decisions.
    ...collectRootProviders(compiler.testModuleType, roots),
    declarations: new Set(),
    nodeProviders: new Set(),
    sources: new Set(),
    restorers,
    injector,
    mockRoots,
    mocks: new Map(),
    scopedMocks: new Map(),
    policies: new Map(),
    // TestBed records explicit overrides before creating the environment injector.
    overrides: compiler.providerOverridesByToken,
    restoreDeclarations: () => {
      while (restorers.length > 0) {
        restorers.pop()!();
      }
    },
    restore: () => {
      config.restoreDeclarations();
      if (installed.delete(injector)) {
        restoreInjector();
      }
    },
    touches: roots,
  };

  // Several builders can contribute declarations to a single testing module.
  config.sources.add(declarations);
  if (active) {
    config.mockRoots ||= mockRoots;
    for (const token of roots) {
      config.touches.add(token);
    }
  } else {
    installed.set(injector, config);
    restoreInjector = installInjector(config);
    injector.onDestroy(config.restore);
  }
  for (const service of moduleServices) {
    config.moduleServices.add(service);
  }
  if (policies) {
    for (const declaration of policies.declarations.keys()) {
      config.policies.set(declaration, policies);
    }
  }
  // A component's cached TView retains child factories, including those inside embedded templates.
  // Compile fresh views with this injector's factories and return the previous views during teardown.
  for (const component of components) {
    const definition = (component as { ɵcmp: { tView: unknown } }).ɵcmp;
    const previous = definition.tView;
    definition.tView = null;
    restorers.push(() => {
      definition.tView = previous;
    });
  }
  for (const declaration of declarations) {
    if (!config.declarations.has(declaration)) {
      config.declarations.add(declaration);
      installDeclaration(declaration, config, restorers);
    }
  }
};

export const runRuntimeInject = (injector: any, factory: () => any): any => {
  const config = installed.get(injector) as RuntimeInjectConfig;
  const previous = config.construction;
  config.construction = {};
  try {
    return factory();
  } finally {
    config.construction = previous;
  }
};

export const resetRuntimeInject = (): void => {
  for (const config of installed.values()) {
    config.restore();
  }
};
