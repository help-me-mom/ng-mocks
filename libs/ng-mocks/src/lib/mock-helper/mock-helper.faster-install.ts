import * as angularCore from '@angular/core';
import { getTestBed, TestBed, TestBedStatic, TestModuleMetadata } from '@angular/core/testing';

import coreDefineProperty from '../common/core.define-property';
import {
  getTestBedDeclarations,
  getTestBedImports,
  getTestBedInjector,
  getTestBedProviders,
  isEnvironmentProviders,
  readField,
  readProviderToken,
} from '../common/core.helpers';
import { configureRenderModule, getTestModuleOptions, isRenderModule } from '../common/ng-mocks-test-module-metadata';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';

import { getTestBedFixtures, isActiveFixture, resetFixtureSearch } from './func.get-last-fixture';
import {
  getDeferredReset,
  recordNativeChange,
  recordNativeOverride,
  rememberSharedSetup,
  resetFasterTestBed,
  startNativeChange,
} from './mock-helper.faster-overrides';
import mockHelperFlushTestBed from './mock-helper.flush-test-bed';

const hooks: {
  after: Array<
    (original: TestBedStatic['resetTestingModule'], instance: TestBedStatic) => TestBedStatic['resetTestingModule']
  >;
  before: Array<
    (
      original: TestBedStatic['configureTestingModule'],
      instance: TestBedStatic,
    ) => TestBedStatic['configureTestingModule']
  >;
} = ngMocksUniverse.global.get('faster-hooks') || {
  after: [],
  before: [],
};
ngMocksUniverse.global.set('faster-hooks', hooks);

const createApplyHooks = <T>(
  original: T,
  instance: TestBedStatic,
  getHooks: () => Array<(original: T, instance: TestBedStatic) => T>,
) => {
  let applied: Array<(original: T, instance: TestBedStatic) => T> = [];
  let final = original;

  return () => {
    const callbacks = getHooks();
    let changed = callbacks.length !== applied.length;
    for (let i = 0; !changed && i < callbacks.length; i += 1) {
      changed = callbacks[i] !== applied[i];
    }
    if (changed) {
      final = original;
      for (const callback of callbacks) {
        final = callback(final, instance);
      }
      applied = [...callbacks];
    }

    return final;
  };
};

// The scheduler export is absent on older Angular targets.
const core: Record<string, unknown> = { ...angularCore };

// Angular registers the scheduler and NgZone together for zoneless change detection.
const isChangeDetectionGroup = (entry: unknown) => {
  // importProvidersFrom can flatten the scheduler alongside application providers.
  if (!core.ɵChangeDetectionScheduler || !isEnvironmentProviders(entry) || readField(entry, 'ɵfromNgModule')) {
    return false;
  }
  const providers = readField(entry, 'ɵproviders');
  if (!Array.isArray(providers)) {
    return false;
  }
  let zone = false;
  let scheduler = false;
  for (let index = 0; index < providers.length; index += 1) {
    const token = readProviderToken(readField(providers, index));
    zone ||= token === core.NgZone;
    scheduler ||= token === core.ɵChangeDetectionScheduler;
  }
  return zone && scheduler;
};

// A deferred reset must finish before Angular installs new registrations.
// Keep option-only and zoneless setup reusable. Leave getters for Angular to read.
const changesDeferredModule = (moduleDef: TestModuleMetadata) => {
  for (const key of ['declarations', 'imports', 'schemas', 'providers'] as const) {
    if (!(key in moduleDef)) {
      continue;
    }
    const entries = readField(moduleDef, key);
    if (!Array.isArray(entries)) {
      return true;
    }
    for (let index = 0; index < entries.length; index += 1) {
      if (key !== 'providers' || !isChangeDetectionGroup(readField(entries, index))) {
        return true;
      }
    }
  }
  return false;
};

// Read the lists Angular stored. Reading the supplied metadata again can invoke its getters twice.
const moduleSize = () => {
  const bed = getTestBed() as {
    _schemas?: unknown[];
    _compiler?: { schemas?: unknown[] };
  };
  return (
    getTestBedDeclarations().length + getTestBedImports().length + (bed._schemas ?? bed._compiler?.schemas ?? []).length
  );
};

const moduleProviders = () => getTestBedProviders() ?? [];

const recordProviderChanges = (firstProvider: number, local: boolean) => {
  let changed = false;
  const providers = moduleProviders();
  for (let index = firstProvider; index < providers.length; index += 1) {
    if (!isChangeDetectionGroup(providers[index])) {
      changed = true;
    } else if (local) {
      getGlobalState('bullet:zoneless', () => [] as unknown[]).push(providers[index]);
    }
  }
  return changed;
};

// Angular resolves the last registration. Skip unrelated providers, but include
// an NgZone override in a nested array or environment provider group.
const lastSchedulerProvider = (providers: unknown[]): unknown => {
  for (let index = providers.length - 1; index >= 0; index -= 1) {
    const entry = readField(providers, index);
    const nested = isEnvironmentProviders(entry) ? readField(entry, 'ɵproviders') : entry;
    if (Array.isArray(nested)) {
      const provider = lastSchedulerProvider(nested);
      if (provider) {
        return provider;
      }
      continue;
    }
    const token = readProviderToken(entry);
    if (token === core.NgZone || token === core.ɵChangeDetectionScheduler) {
      return entry;
    }
  }
  return undefined;
};

// Angular appends the group to the compiler's provider list. Remove each local
// registration by identity so the next injector uses the shared scheduler.
const resetChangeDetection = () => {
  const { global } = ngMocksUniverse;
  const groups: unknown[] | undefined = global.get('bullet:zoneless');
  if (!groups) {
    return;
  }
  global.delete('bullet:zoneless');
  const providers = moduleProviders();
  const scheduler = getTestBedInjector() && lastSchedulerProvider(providers);
  for (const group of groups) {
    for (let index = providers.length - 1; index >= 0; index -= 1) {
      if (providers[index] === group) {
        providers.splice(index, 1);
        break;
      }
    }
  }
  // A second registration of the same shared scheduler leaves the injector valid.
  if (!scheduler || lastSchedulerProvider(providers) === scheduler) {
    return;
  }
  // Live fixtures keep their injector until teardown. Otherwise the cached
  // injector would still supply the removed NgZone on the next builder hit.
  for (const fixture of getTestBedFixtures()) {
    if (isActiveFixture(fixture)) {
      return;
    }
  }
  mockHelperFlushTestBed(true);
};

const configureTestingModule = (
  original: TestBedStatic['configureTestingModule'],
  instance: TestBedStatic,
): TestBedStatic['configureTestingModule'] => {
  const applyHooks = createApplyHooks(original, instance, () => hooks.before);

  return (moduleDef: TestModuleMetadata) => {
    if ((TestBed as any).ngMocksFasterLock) {
      return original.call(instance, moduleDef);
    }

    const { global } = ngMocksUniverse;
    const scope = global.get('bullet:stack:id');
    const shared = scope?.shared;
    const render = isRenderModule(moduleDef);
    // Platform defaults can add providers even when the caller supplied only options.
    const registrations = !render && global.has('bullet') && changesDeferredModule(moduleDef);
    const reusable = render || registrations ? undefined : getDeferredReset();
    const native = registrations && startNativeChange();
    const compiling = global.get('builder:config')?.applyingCallbacks;
    const local = !render && scope && !shared && !compiling;
    // Later beforeEach registrations still belong to the initial beforeAll setup.
    if (!global.has('bullet:customized')) {
      global.set('bullet:customized', global.get('bullet:stack:id'));
    }

    const final = applyHooks();

    try {
      coreDefineProperty(TestBed, 'ngMocksFasterLock', true);

      // Angular accepts new providers only before injection. Keep the compiled module.
      if (reusable && getTestBedInjector()) {
        mockHelperFlushTestBed(true);
      }
      const size = native ? moduleSize() : 0;
      const firstProvider = native || local ? moduleProviders().length : 0;
      const result = final.call(instance, moduleDef);
      const owner = global.get('bullet:customized');
      // Native beforeAll registrations remain in place when a child suite starts.
      // The first builder extends them without replacing a previous test module.
      if (owner?.shared && (compiling || !shared)) {
        owner.configured = true;
        // A nested beforeEach can compile a module on top of shared providers.
        // A cache hit keeps the scope that originally compiled it.
        if (compiling) {
          owner.builderScope = shared ? undefined : scope;
        }
      }
      const changed = (native || local) && recordProviderChanges(firstProvider, local);
      // An explicit factory.configureTestBed() in beforeAll installs shared declarations.
      if (moduleDef !== scope?.options) {
        rememberSharedSetup(() =>
          render ? configureRenderModule(moduleDef) : TestBed.configureTestingModule(moduleDef),
        );
      }
      if (reusable) {
        // Angular appends providers but replaces the module options on each call.
        reusable.setup = {
          ...getTestModuleOptions(),
          providers: [...(reusable.setup?.providers ?? []), ...(moduleDef.providers ?? [])],
        };
      } else if (native && (changed || moduleSize() !== size)) {
        recordNativeChange();
      }
      return result;
    } finally {
      coreDefineProperty(TestBed, 'ngMocksFasterLock', undefined);
    }
  };
};

// Native setup can instantiate the module without running a builder.
// View Engine also caches a compiled factory before creating the injector.
const hasCompiledModule = () => !!getTestBedInjector() || !!readField(getTestBed(), '_moduleFactory');

const resetTestingModule = (
  original: TestBedStatic['resetTestingModule'],
  instance: TestBedStatic,
): TestBedStatic['resetTestingModule'] => {
  const applyHooks = createApplyHooks(original, instance, () => hooks.after);

  return () => {
    if ((TestBed as any).ngMocksFasterLock) {
      return original.call(instance);
    }

    const { global } = ngMocksUniverse;
    const owner = global.get('bullet:customized');
    if (global.has('bullet')) {
      // Some runners reset before the first beforeEach. Keep the shared registrations.
      // If a test also queued an override, replay only the shared setup.
      if (owner?.shared && !owner.configured && !hasCompiledModule()) {
        if (global.has('bullet:native')) {
          resetFasterTestBed();
        }
        return instance;
      }
      if (global.has('bullet:customized')) {
        resetChangeDetection();
        resetFixtureSearch();
        global.set('bullet:reset', {
          local: !owner?.shared || !!owner.builderScope || global.has('bullet:native'),
        });
        // A native registration before compilation is absent from the builder's cache key.
        if (global.has('bullet:native') && global.get('builder:config')?.promise) {
          global.delete('builder:config');
        }
        return instance;
      }
      // A direct injection can create a module without any configuration to reuse.
      // Discard that module or a queued override immediately and silently.
      if (!global.has('bullet:native') && !hasCompiledModule()) {
        return instance;
      }
    }
    if (owner?.shared) {
      owner.setup = [];
      owner.options = undefined;
      owner.configured = false;
      owner.builderScope = undefined;
      owner.changed = false;
    }
    global.delete('bullet:zoneless');
    global.delete('bullet:native');
    global.delete('bullet:customized');
    global.delete('bullet:reset');

    const final = applyHooks();

    try {
      coreDefineProperty(TestBed, 'ngMocksFasterLock', true);

      return final.call(instance);
    } finally {
      coreDefineProperty(TestBed, 'ngMocksFasterLock', undefined);
    }
  };
};

export default () => {
  if (!(TestBed as any).ngMocksFasterInstalled) {
    // An outer beforeEach can register providers before the suite's own hook runs.
    // Use the same test scope for those registrations and for the rest of the test.
    if (typeof beforeEach !== 'undefined') {
      beforeEach(() => {
        const { global } = ngMocksUniverse;
        const scope = global.get('bullet:stack:id');
        if (scope?.shared) {
          global.set('bullet:stack:id', scope.each);
        }
      });
    }
    TestBed.configureTestingModule = configureTestingModule(TestBed.configureTestingModule as never, TestBed as never);
    TestBed.resetTestingModule = resetTestingModule(TestBed.resetTestingModule as never, TestBed as never);
    coreDefineProperty(TestBed, 'ngMocksFasterInstalled', true);
  }

  const testBed = getTestBed();
  if (!(testBed as any).ngMocksFasterInstalled) {
    // These static methods delegate to this instance without calling configureTestingModule or overrideComponent.
    for (const method of ['configureCompiler', 'overrideProvider', 'overrideTemplateUsingTestingModule'] as const) {
      const original: (...args: never[]) => unknown = testBed[method];
      coreDefineProperty(testBed, method, (...args: never[]) => {
        const native = startNativeChange();
        const result = original.apply(testBed, args);
        recordNativeOverride(native, () => {
          const apply: (...params: never[]) => unknown = testBed[method];
          apply.apply(testBed, args);
        });
        return result;
      });
    }
    testBed.configureTestingModule = configureTestingModule(testBed.configureTestingModule as never, testBed as never);
    testBed.resetTestingModule = resetTestingModule(testBed.resetTestingModule as never, testBed as never);
    coreDefineProperty(testBed, 'ngMocksFasterInstalled', true);
  }

  return hooks;
};
