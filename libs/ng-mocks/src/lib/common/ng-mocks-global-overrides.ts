import { DebugElement, Provider } from '@angular/core';
import { getTestBed, MetadataOverride, TestBed, TestBedStatic, TestModuleMetadata } from '@angular/core/testing';

import { hasDeferredGutsProvider } from '../mock/check-guts-cache';
import funcExtractTokens from '../mock-builder/func.extract-tokens';
import { ngMocks } from '../mock-helper/mock-helper';
import mockHelperFasterInstall from '../mock-helper/mock-helper.faster-install';
import mockHelperFlushTestBed from '../mock-helper/mock-helper.flush-test-bed';
import { activateReplacementTemplates, refreshReplacementTemplates } from '../mock-module/replacement-templates';

import coreDefineProperty from './core.define-property';
import { flatten } from './core.helpers';
import { AnyType } from './core.types';
import funcApplyTestBedOverride from './func.apply-test-bed-override';
import { getSourceOfMock } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isMockNgDef } from './func.is-mock-ng-def';
import { withMockResolver } from './func.resolve-module-entry';
import { resetDeclarationFactories } from './ng-mocks-declaration-factories';
import { installViewEngineAccessors } from './ng-mocks-form-declarations';
import { installFormListeners } from './ng-mocks-form-listeners';
import { rememberMockDeclarations, resetInjectedDeclarations } from './ng-mocks-injected-declarations';
import { getModuleResolutionScope } from './ng-mocks-module-resolutions';
import { refreshPipeWrappers } from './ng-mocks-pipe-wrappers';
import { applyPlatformOverrides, defineTouches } from './ng-mocks-platform-overrides';
import { resetRuntimeInject } from './ng-mocks-runtime-inject';
import {
  deferConfiguration,
  installTemplateOverrides,
  refreshProviderDefaults,
  registered,
  rememberTemplateDeclaration,
  replayPendingModules,
  resetTemplateOverrides,
} from './ng-mocks-template-overrides';
import { installTestBedInjection, resetSpyInjectors } from './ng-mocks-test-bed-injection';
import resolveTestBedModule from './ng-mocks-test-bed-module';
import {
  applyProviderDefaults,
  builderDefaults,
  extractBuilderDefaults,
  resetProviderDefaults,
  withMetadata,
} from './ng-mocks-test-bed-providers';
import {
  getTestModuleOptions,
  rememberTestModuleOptions,
  resetTestModuleOptions,
} from './ng-mocks-test-module-metadata';
import ngMocksUniverse from './ng-mocks-universe';
import { installViewContainer } from './ng-mocks-view-container';

const syncMockAnnotations = (source: AnyType<unknown>, metadata: Record<string, unknown>): void => {
  if (!isMockNgDef(source, 'm') && !isMockNgDef(source, 'c') && !isMockNgDef(source, 'd')) {
    return;
  }
  // Older Ivy also verifies the generated annotation when resolving module scopes.
  const annotation = (source as AnyType<unknown> & { __annotations__: [Record<string, unknown>] }).__annotations__[0];
  for (const key of Object.keys(metadata)) {
    if (metadata[key] === undefined) {
      delete annotation[key];
    } else {
      annotation[key] = metadata[key];
    }
  }
};

const applyOverrides = (overrides: Map<AnyType<any>, [MetadataOverride<any>, MetadataOverride<any>]>): void => {
  // eslint-disable-next-line unicorn/no-useless-spread -- Keep the pending list stable across TestBed override calls.
  for (const [def, [override, original]] of [...overrides]) {
    (TestBed as any).ngMocksOverrides.set(def, {
      ...original,
      override,
    });
    syncMockAnnotations(def, override.set!);
    funcApplyTestBedOverride(def, override);
  }
};

// Angular destroys active fixtures on reset even when it retains their module.
// The preliminary flush below would otherwise detach the injector first.
const flushOverrides = (errors: unknown[]) => {
  const instance = getTestBed() as unknown as {
    destroyActiveFixtures?: () => void;
    shouldTearDownTestingModule?: () => boolean;
  };
  try {
    if (!instance.shouldTearDownTestingModule?.()) {
      instance.destroyActiveFixtures?.();
    }
  } catch (error) {
    errors.push(error);
  }
  try {
    ngMocks.flushTestBed();
  } catch (error) {
    errors.push(error);
  }
  // Restoring the original metadata must not replay the outgoing mock selections.
  resetInjectedDeclarations();
};

// Thanks Ivy and its TestBed.override - it does not clean up leftovers.
const applyNgMocksOverrides = (testBed: TestBedStatic & { ngMocksOverrides?: Map<any, any> }): void => {
  const errors: unknown[] = [];
  try {
    if (testBed.ngMocksOverrides?.size) {
      flushOverrides(errors);
      // eslint-disable-next-line unicorn/no-useless-spread -- TestBed override calls can update the shared registry.
      for (const [def, original] of [...testBed.ngMocksOverrides]) {
        try {
          funcApplyTestBedOverride(def, original);
        } catch (error) {
          errors.push(error);
        } finally {
          syncMockAnnotations(def, original.set!);
        }
      }
    }
  } finally {
    testBed.ngMocksOverrides = undefined;
  }
  if (errors.length > 0) {
    throw errors[0];
  }
};

const initTestBed = () => {
  installTestBedInjection(TestBed as never);
  installTestBedInjection(getTestBed() as never);
  installTemplateOverrides(getTestBed());
  if (!(TestBed as any).ngMocksSelectors) {
    coreDefineProperty(TestBed, 'ngMocksSelectors', new Set());
  }
  // istanbul ignore else
  if (!(TestBed as any).ngMocksOverrides) {
    coreDefineProperty(TestBed, 'ngMocksOverrides', new Map());
  }
};

const collectMockDeclarations = (moduleDef: TestModuleMetadata, mocks?: Map<any, any>): Map<any, any> | undefined => {
  let result = mocks;

  for (const key of ['imports', 'declarations'] as const) {
    for (const declaration of flatten(moduleDef[key] || [])) {
      const def = funcGetType(declaration);
      rememberTemplateDeclaration(def);
      activateReplacementTemplates(def);
      if (isMockNgDef(def)) {
        const source = getSourceOfMock(def);
        if (result?.get(source) === def) {
          continue;
        }
        if (result === mocks) {
          result = new Map(mocks);
        }
        result!.set(source, def);
      }
    }
  }

  return result?.size ? result : undefined;
};

// Discovery and replay can visit the same wrapper. Resolve its providers once per configuration.
const prepareTestModule = (moduleDef: TestModuleMetadata) =>
  withMockResolver(() => {
    const fallbacks: Provider[] = [];
    const resolved = resolveTestBedModule(moduleDef, fallbacks);
    if (!resolved) {
      return;
    }

    const testBed = getTestBed();

    const providers = funcExtractTokens(resolved.providers);
    // defineTouches can add metadata to a native setup. Keep the caller's
    // object reusable after reset without treating it as a builder result.
    const request = providers.touches && builderDefaults.get(providers.touches);
    const finalModuleDef = request
      ? extractBuilderDefaults(resolved, request.providers, fallbacks)
      : withMetadata(resolved, { providers: resolved.providers?.slice() });
    const { mocks, overrides } = providers;
    // touches are important, therefore we are trying to fetch them from the known providers.
    const touches = defineTouches(testBed, finalModuleDef, providers.touches);

    if (mocks) {
      mockHelperFlushTestBed();
      registered.mocks = mocks;
    }

    // Keep direct module selections across configurations as well as the injectable declarations.
    registered.scope = getModuleResolutionScope(ngMocksUniverse.cacheDeclarations);
    rememberMockDeclarations(collectMockDeclarations(finalModuleDef, mocks));
    replayPendingModules(testBed);

    // istanbul ignore else
    if (overrides) {
      applyOverrides(overrides);
    }
    // _testModuleRef exists only after the 1st call,
    // so we shouldn't override platform again.
    if (touches && !(testBed as any)._instantiated && !(testBed as any)._testModuleRef) {
      applyPlatformOverrides(testBed, touches, fallbacks, request?.explicit);
    }

    const configured = applyProviderDefaults(finalModuleDef, fallbacks, request);
    if (touches) {
      activateReplacementTemplates(touches);
      // An existing MockModule can be nested in a shared testing module.
      // Reuse the registrations already visited by the builder or TestBed.
      for (const declaration of touches) {
        activateReplacementTemplates(declaration);
      }
    }
    refreshProviderDefaults();
    return configured;
  });

const hasDeferredProvider = (metadata: TestModuleMetadata) => {
  if (!metadata || !ngMocksUniverse.config.has('ngMocksGutsChoices')) {
    return false;
  }
  const seen = new Set<object>();
  for (const list of [metadata.imports, metadata.declarations, metadata.providers]) {
    if (hasDeferredGutsProvider(list, seen)) {
      return true;
    }
  }
  // A copied array carries its choices on the generated imports.
  for (const entry of flatten(metadata.imports)) {
    if (hasDeferredGutsProvider(entry, seen)) {
      return true;
    }
  }
  return false;
};

const configureTestingModule =
  (
    original: TestBedStatic['configureTestingModule'],
    instance: TestBedStatic,
  ): TestBedStatic['configureTestingModule'] =>
  (moduleDef: TestModuleMetadata) => {
    initTestBed();
    if (
      deferConfiguration(
        () => hasDeferredProvider(moduleDef),
        () => getTestBed().configureTestingModule(moduleDef),
      )
    ) {
      rememberTestModuleOptions(moduleDef);
      return original.call(instance, getTestModuleOptions());
    }
    const finalModuleDef = prepareTestModule(moduleDef);
    if (!finalModuleDef) {
      return original.call(instance, moduleDef);
    }

    const result = original.call(instance, finalModuleDef);
    refreshReplacementTemplates(getTestBed());
    refreshPipeWrappers(getTestBed());
    rememberTestModuleOptions(finalModuleDef);

    return result;
  };

const resetTestingModule =
  (original: TestBedStatic['resetTestingModule'], instance: TestBedStatic): TestBedStatic['resetTestingModule'] =>
  () => {
    ngMocksUniverse.global.delete('builder:config');
    resetProviderDefaults();
    resetTestModuleOptions();
    (TestBed as any).ngMocksSelectors = undefined;
    const errors: unknown[] = [];
    try {
      applyNgMocksOverrides(TestBed);
    } catch (error) {
      errors.push(error);
    }

    let result: ReturnType<TestBedStatic['resetTestingModule']> = instance;
    try {
      result = original.call(instance);
    } catch (error) {
      errors.push(error);
    } finally {
      // Fixture destroy callbacks can still request runtime mocks from the environment injector.
      resetInjectedDeclarations();
      resetSpyInjectors();
      resetRuntimeInject();
      // Older Ivy TestBed versions restore directive definitions but leave recompiled factories behind.
      resetDeclarationFactories();
      resetTemplateOverrides();
    }
    if (errors.length > 0) {
      throw errors[0];
    }

    return result;
  };

const install = () => {
  // istanbul ignore else
  if (!(TestBed as any).ngMocksOverridesInstalled) {
    const hooks = mockHelperFasterInstall();
    installViewContainer();
    installViewEngineAccessors(DebugElement.prototype);
    installFormListeners();
    initTestBed();

    // The first test can inject directly after the runner creates the compiler.
    const bed = getTestBed();
    const initialize = bed.initTestEnvironment;
    coreDefineProperty(bed, 'initTestEnvironment', (...args: Parameters<typeof initialize>) => {
      const result = initialize.apply(bed, args);
      installTemplateOverrides(bed);
      return result;
    });

    // istanbul ignore else
    if (hooks.before.indexOf(configureTestingModule) === -1) {
      hooks.before.push(configureTestingModule);
    }
    // istanbul ignore else
    if (hooks.after.indexOf(resetTestingModule) === -1) {
      hooks.after.push(resetTestingModule);
    }

    coreDefineProperty(TestBed, 'ngMocksOverridesInstalled', true);
  }
};

install();
