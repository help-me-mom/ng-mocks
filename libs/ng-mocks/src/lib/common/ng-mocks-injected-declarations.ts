import { TestBed } from '@angular/core/testing';

import { getProviderSpyFactory } from '../mock-helper/mock-helper.auto-spy';
import { applyPartialMock, applyStubOverrides } from '../mock-helper/mock-helper.stub';
import helperMockService from '../mock-service/helper.mock-service';
import helperReplayInstance, {
  replayPartialEdits,
  snapshotMembers,
  snapshotPartial,
  snapshotSeed,
  visitProviderSpies,
} from '../mock-service/helper.replay-instance';
import { snapshotSpyDefault, spyChanged } from '../mock-service/helper.spy-changed';

import coreDefineProperty from './core.define-property';
import { getSourceOfMock } from './func.get-source-of-mock';
import funcIsMock from './func.is-mock';
import { isMockNgDef } from './func.is-mock-ng-def';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

type NgMocksInjectedDeclaration = {
  initial?: ReturnType<typeof snapshotSeed>;
  resolved?: any;
  seed: any;
};

type NgMocksTestBed = typeof TestBed & {
  ngMocksInjectedDeclarations?: Map<any, NgMocksInjectedDeclaration>;
  ngMocksMockDeclarations?: Map<any, any>;
};

const getNgMocksTestBed = (): NgMocksTestBed => TestBed as never;

const hasTrackableInstance = (value: any): boolean =>
  value !== null && (typeof value === 'function' || typeof value === 'object');

const isMockedDeclaration = (declaration: any): boolean =>
  !!declaration && (isMockNgDef(declaration, 'c') || isMockNgDef(declaration, 'd') || isMockNgDef(declaration, 'p'));

const getMockDeclaration = (source: any): any => {
  if (typeof source !== 'function') {
    return undefined;
  }

  const declaration = getNgMocksTestBed().ngMocksMockDeclarations?.get(source);
  return isMockedDeclaration(declaration) ? declaration : undefined;
};

const getTrackedDeclaration = (token: any): any => {
  if (typeof token !== 'function') {
    return undefined;
  }

  const source = getSourceOfMock(token);
  const declaration = getMockDeclaration(source);

  return declaration ? source : undefined;
};

const getInjectedDeclarations = (): Map<any, NgMocksInjectedDeclaration> => {
  const testBed = getNgMocksTestBed();

  if (!testBed.ngMocksInjectedDeclarations) {
    coreDefineProperty(TestBed, 'ngMocksInjectedDeclarations', new Map());
  }

  return getNgMocksTestBed().ngMocksInjectedDeclarations as Map<any, NgMocksInjectedDeclaration>;
};

// A partial MockProvider applies between the defaults and MockInstance.
// Retain the supplied descriptors without invoking the factory a second time.
interface ProviderSpy {
  initialized?: boolean;
  edited: () => boolean;
  fallback: ReturnType<typeof snapshotSpyDefault>;
}
interface ProviderPartial {
  customization: unknown;
  partial: object;
  spies: Map<object, ProviderSpy>;
}
const partials = getGlobalState('mock:providerPartials', () => new WeakMap<object, ProviderPartial>());

const captureProviderSpy = (spy: object): ProviderSpy => ({
  fallback: snapshotSpyDefault(spy),
  edited: spyChanged(spy)!,
});

export const applyProviderPartial = (source: unknown, value: unknown, override: unknown) => {
  const instance = applyPartialMock(value, override);
  if (getMockDeclaration(source) && override && typeof override === 'object') {
    const partial = {};
    applyStubOverrides(partial, override, []);
    const spies = new Map<object, ProviderSpy>();
    // Vitest can expose the next queued return as its implementation.
    // Capture the provider default before MockInstance queues a return.
    visitProviderSpies(partial, spy => {
      if (!spies.has(spy)) {
        spies.set(spy, captureProviderSpy(spy));
      }
      return spy;
    });
    partials.set(instance, { customization: ngMocksUniverse.configInstance.get(source), partial, spies });
    snapshotPartial(instance, partial);
  }
  return instance;
};

export const getInjectedPartial = (source: unknown) => {
  const entry = getNgMocksTestBed().ngMocksInjectedDeclarations?.get(source);
  const record = entry && partials.get(entry.seed);
  return (
    entry &&
    record && { entry, record, sameCustomization: record.customization === ngMocksUniverse.configInstance.get(source) }
  );
};

export const applyInjectedPartial = (
  instance: object,
  { entry, record, sameCustomization }: NonNullable<ReturnType<typeof getInjectedPartial>>,
  customize: boolean,
) => {
  const { partial, spies } = record;
  applyStubOverrides(instance, partial, []);
  if (customize) {
    replayPartialEdits(entry.seed, instance, partial, entry.initial);
  }
  const replacements = new Map<object, object>();
  const originals = new Map<object, () => object>();
  // The same callback can configure a spy on a child and leave the module seed untouched.
  if (spies.size > 0 || customize) {
    visitProviderSpies(instance, (original, key) => {
      // Replacements made after injection need their own local strategy too.
      const plan =
        spies.get(original) ??
        (customize && Object.prototype.hasOwnProperty.call(partial, key) ? captureProviderSpy(original) : undefined);
      if (!plan || (!customize && !plan.initialized)) {
        return original;
      }
      // A partial can supply the same spy under more than one name.
      const existing = replacements.get(original);
      if (existing) {
        return existing;
      }
      const mock = helperMockService.mockFunction;
      const factory = getProviderSpyFactory(original);
      const spy = factory && factory !== mock.customMockFunction ? factory(String(key)) : mock(String(key));
      // Native ESM may expose only the supplied spy, without a factory for new ones.
      if ('mockName' in original && !('mockName' in spy)) {
        return original;
      }
      const edited = plan.edited();
      const fallback = edited ? snapshotSpyDefault(original) : plan.fallback;
      // Reading an unmodified provider inside the callback consumes its own queue.
      const readProvider = edited || !plan.initialized;
      // Private argument matches remain on the supplied spy. A cleared
      // callback must not reintroduce a match from the injected instance.
      const keepMatches = sameCustomization || readProvider;
      fallback(spy, match => keepMatches && (match || (readProvider && !changed())));
      const changed = spyChanged(spy)!;
      originals.set(spy, () => (plan.initialized || changed() ? spy : original));
      replacements.set(original, spy);
      return spy;
    });
  }
  snapshotPartial(instance, partial);
  return () => {
    if (originals.size > 0) {
      visitProviderSpies(instance, spy => originals.get(spy)?.() ?? spy);
    }
  };
};

export const beforeDeclarationOverrides = (source: unknown, instance: unknown): void => {
  if (funcIsMock(instance) && getMockDeclaration(source)) {
    snapshotMembers(instance);
  }
};

const resolveTrackedDeclaration = (source: any, result: any): any => {
  if (!source || !hasTrackableInstance(result)) {
    return result;
  }

  const entry = getNgMocksTestBed().ngMocksInjectedDeclarations?.get(source);
  if (!entry || result === entry.seed || result === entry.resolved) {
    return result;
  }

  // Angular created a fresh declaration-local instance. Replay the descriptors from the explicit
  // TestBed.inject seed so spy identities and ad-hoc overrides survive into the rendered instance.
  helperReplayInstance(entry.seed, result, entry.initial);
  entry.resolved = result;

  return result;
};

export const rememberMockDeclarations = (mocks?: Map<any, any>): void => {
  if (!mocks) {
    return;
  }

  const next = getNgMocksTestBed().ngMocksMockDeclarations || new Map();
  for (const [key, value] of mocks) {
    next.set(key, value);
  }

  coreDefineProperty(TestBed, 'ngMocksMockDeclarations', next);
};

export const resetInjectedInstances = (): void => {
  coreDefineProperty(TestBed, 'ngMocksInjectedDeclarations', undefined);
};

export const resetInjectedDeclarations = (): void => {
  resetInjectedInstances();
  coreDefineProperty(TestBed, 'ngMocksMockDeclarations', undefined);
};

export const rememberInjectedDeclaration = (token: any, result: any): any => {
  const source = getTrackedDeclaration(token);
  if (!source || !hasTrackableInstance(result)) {
    return result;
  }

  const injectedDeclarations = getInjectedDeclarations();
  const entry = injectedDeclarations.get(source);
  if (!entry) {
    const partial = partials.get(result);
    if (partial) {
      // A late callback must see explicit edits made since injection.
      for (const [spy, plan] of partial.spies) {
        plan.initialized = plan.edited();
        plan.edited = spyChanged(spy)!;
      }
    }
    injectedDeclarations.set(source, {
      initial: funcIsMock(result) ? snapshotSeed(result) : undefined,
      seed: result,
    });

    return result;
  }

  // Once a local declaration instance has been resolved, TestBed.inject should keep returning that
  // replayed instance instead of the original seed object.
  return entry.resolved ?? entry.seed;
};

export const resolveMockDeclaration = (declaration: any, result: any): any =>
  resolveTrackedDeclaration(getTrackedDeclaration(declaration), result);
