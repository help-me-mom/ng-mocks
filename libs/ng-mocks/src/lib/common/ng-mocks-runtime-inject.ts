import { DOCUMENT } from '@angular/common';
import { InjectionToken, Injector, Provider } from '@angular/core';
import * as angularCore from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import type { RootDependencyPolicies } from '../mock-builder/promise/get-root-dependency-policies';
import helperUseFactory from '../mock-service/helper.use-factory';

import coreDefineProperty from './core.define-property';
import { flatten } from './core.helpers';
import coreReflectProvidedIn from './core.reflect.provided-in';
import funcExtractForwardRef from './func.extract-forward-ref';
import funcGetType from './func.get-type';
import { isNeverMockProvider, protectEffectDependency } from './func.is-never-mock-provider';
import { isNgInjectionToken } from './func.is-ng-injection-token';
import { observeFormDeclaration } from './ng-mocks-form-declarations';
import withDeclarationInjector from './ng-mocks-runtime-inject-declaration';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

interface RuntimeInjectConfig {
  aliases: Map<unknown, unknown>;
  declarations: Set<unknown>;
  injector: any;
  mockRoots: boolean;
  moduleServices: Set<unknown>;
  mocks: Map<any, any>;
  scopedMocks: Map<any, any>;
  policies?: RootDependencyPolicies;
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

const collectRootProviders = (testModuleType: unknown, roots: Set<unknown>): Map<unknown, unknown> => {
  const aliases = new Map<unknown, unknown>();
  // Angular returns recipes in registration order, including imported modules and TestBed overrides.
  for (const provider of flatten<Provider>((angularCore as any).importProvidersFrom(testModuleType))) {
    const token = funcGetType(provider);
    roots.add(token);
    // Let Angular resolve framework aliases such as the change detection scheduler.
    if (
      provider &&
      typeof provider === 'object' &&
      'useExisting' in provider &&
      !provider.multi &&
      !isNeverMockProvider(token)
    ) {
      aliases.set(token, provider.useExisting);
    } else {
      aliases.delete(token);
    }
  }
  return aliases;
};

const resolveRootAlias = (provide: unknown, aliases: Map<unknown, unknown>): unknown => {
  const seen = new Set([provide]);
  let target = provide;
  do {
    target = funcExtractForwardRef(aliases.get(target));
    if (seen.has(target)) {
      return provide; // Angular reports circular aliases.
    }
    seen.add(target);
  } while (aliases.has(target));
  // Leave ordinary aliases and their injection flags to Angular.
  return coreReflectProvidedIn(target) === 'root' ? target : provide;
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
      // A freshly created provider can share an eligible constructor parameter or a root already requested by a field.
      let owner = direct ?? (factoryOwner?.parameters?.has(provide) ? factoryOwner : undefined);
      // Node providers can request a root in a field initializer. They use the test-wide policy.
      if (!owner && construction && !factoryOwner && config.mockRoots) {
        owner = {};
      }
      if (!skipSelf && config.aliases.has(provide) && !config.overrides.has(provide)) {
        // A shared alias can already contain the real service when a field discovers the mock.
        const target = resolveRootAlias(provide, config.aliases);
        if (owner || config.mocks.has(target)) {
          provide = target;
        }
      }
      const usePolicy = !skipSelf && !config.overrides.has(provide);
      if (usePolicy && owner?.policy !== 'keep' && config.mocks.has(provide)) {
        return config.mocks.get(provide);
      }
      // Imported services have no TestBed provider to wrap. Let Angular construct
      // the service in its own injector and apply the requested policy to its fields.
      // A scoped keep ends at the direct dependency. Its fields follow the test-wide policy.
      // Angular resolves each multi entry under its recipe. Look up the public token for that entry.
      const serviceToken =
        provide && typeof provide === 'object' && provide.multi === true ? funcGetType(provide) : provide;
      const service =
        usePolicy &&
        (config.moduleServices.has(serviceToken) ||
          (config.mockRoots && owner?.policy === 'keep' && coreReflectProvidedIn(provide) === 'root'));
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
        const realToken = usePolicy && owner?.policy === 'keep' && config.policies!.realTokens!.get(provide);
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
    const policy = config.policies?.declarations.get(declaration);
    const owner: Construction = policy
      ? { policy, parameters: new Set(config.policies!.constructorParameters.get(declaration)) }
      : {};
    config.construction = owner;
    try {
      const create = () => factory.apply(this, args);
      return policy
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
  if (installed.has(injector)) {
    return;
  }
  if (mockRoots || policies) {
    protectEffectDependency();
  }

  // A flush can retain the previous injector. Transfer this module's shared
  // factories and views only when its replacement takes over.
  for (const previous of installed.values()) {
    if (previous.declarations === declarations) {
      previous.restoreDeclarations();
    }
  }

  const restorers: Array<() => void> = [];
  const { compiler } = getTestBed() as unknown as {
    compiler: { testModuleType: unknown; providerOverridesByToken: Map<unknown, unknown> };
  };
  const roots = decisions ? new Set(decisions) : touches;
  const config: RuntimeInjectConfig = {
    aliases: decisions ? collectRootProviders(compiler.testModuleType, roots) : new Map(),
    declarations,
    injector,
    mockRoots,
    moduleServices,
    mocks: new Map(),
    scopedMocks: new Map(),
    policies,
    // TestBed records user overrides and ngMocks.globalMock overrides here before creating the environment injector.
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

  installed.set(injector, config);
  const restoreInjector = installInjector(config);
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
    installDeclaration(declaration, config, restorers);
  }

  injector.onDestroy(config.restore);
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
