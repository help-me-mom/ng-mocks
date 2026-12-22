import { TestBed } from '@angular/core/testing';

import { getProviderSpyFactory } from '../mock-helper/mock-helper.auto-spy';
import { applyPartialMock, applyStubOverrides } from '../mock-helper/mock-helper.stub';
import { getGeneratedSpyFactory } from '../mock-service/helper.mock-function';
import helperMockService from '../mock-service/helper.mock-service';
import helperReplayInstance, {
  rememberConstructed,
  replayPartialEdits,
  snapshotMembers,
  snapshotPartial,
  snapshotSeed,
  visitProviderSpies,
} from '../mock-service/helper.replay-instance';
import { snapshotSpyDefault, spyChanged } from '../mock-service/helper.spy-changed';

import coreDefineProperty from './core.define-property';
import { Type } from './core.types';
import { hasDeclarationMetadata } from './func.get-ng-type';
import { getRegisteredDeclaration } from './func.get-registered-declaration';
import { getSourceOfMock, readRegisteredSource } from './func.get-source-of-mock';
import funcIsMock from './func.is-mock';
import { isNgDef } from './func.is-ng-def';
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

// Ivy provides the declaration kind alongside the factory. Avoid reflecting service constructors.
const isDeclaration = (source: Type<unknown>) => {
  if ('ɵfac' in source) {
    return 'ɵcmp' in source || 'ɵdir' in source || 'ɵpipe' in source;
  }
  return hasDeclarationMetadata(source) && (isNgDef(source, 'c') || isNgDef(source, 'd') || isNgDef(source, 'p'));
};

const getTrackedDeclaration = (token: any): any => {
  if (typeof token !== 'function') {
    return undefined;
  }

  const source = getSourceOfMock(token);
  if (!isDeclaration(source)) {
    return undefined;
  }
  const declaration = getRegisteredDeclaration(source) ?? getNgMocksTestBed().ngMocksMockDeclarations?.get(source);
  // A registered mock can carry just the source field. A kept class can have its own mockOf.
  return declaration !== source && readRegisteredSource(declaration) === source ? source : undefined;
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
  if (hasDeclarationMetadata(source) && override && typeof override === 'object') {
    const partial = {};
    applyStubOverrides(partial, override, []);
    // A default can replace the original mock with a different instance.
    if (!snapshotPartial(instance, partial)) {
      return instance;
    }
    const spies = new Map<object, ProviderSpy>();
    // Vitest can expose the next queued return as its implementation.
    // Capture the provider default before MockInstance queues a return.
    visitProviderSpies(partial, spy => {
      if (!spies.has(spy)) {
        spies.set(spy, captureProviderSpy(spy));
      }
      return spy;
    });
    partials.set(instance, { partial, spies });
  }
  return instance;
};

export const getInjectedPartial = (source: unknown) => {
  const entry = getNgMocksTestBed().ngMocksInjectedDeclarations?.get(source);
  if (!entry) {
    return undefined;
  }
  const record = partials.get(entry.seed);
  // Plain value providers have no construction snapshot. Their own members are explicit.
  const { members, overloads } = entry.initial ?? { members: new Map(), overloads: [] };
  // MockInstance appends registrations. A reset or a scope restore can remove earlier entries.
  const active = ngMocksUniverse.configInstance.get(source)?.overloads || [];
  let retained = 0;
  while (retained < overloads.length && overloads[retained] === active[retained]) {
    retained += 1;
  }
  // Without a partial, only a new callback needs to see edits before final replay.
  if (!record && retained === active.length) {
    return undefined;
  }
  const sameCustomization = retained === active.length && retained === overloads.length;
  return { seed: entry.seed, members, record, retained, sameCustomization };
};

export const applyInjectedPartial = (
  instance: object,
  { seed, members, record, retained, sameCustomization }: NonNullable<ReturnType<typeof getInjectedPartial>>,
  customize: boolean,
) => {
  const originals = new Map<object, () => object>();
  const replacements = new Map<object, object>();
  // The same callback can configure a spy on a child and leave the module seed untouched.
  const isolate = (edits?: ReturnType<typeof replayPartialEdits>) => {
    visitProviderSpies(instance, (original, key) => {
      const plan = record?.spies.get(original);
      if (edits ? !edits.has(original) : !plan || (!customize && !plan.initialized)) {
        return original;
      }
      // A partial can supply the same spy under more than one name.
      const existing = replacements.get(original);
      if (existing) {
        return existing;
      }
      const mock = helperMockService.mockFunction;
      const factory = getGeneratedSpyFactory(original) ?? getProviderSpyFactory(original);
      let spy = factory && factory !== mock.customMockFunction ? factory(String(key)) : mock(String(key));
      if (spy === original) {
        // A shared or one-shot factory can still supply a standard runner spy.
        const runner = getProviderSpyFactory(original);
        if (runner && runner !== factory) {
          spy = runner(String(key));
        }
      }
      // Some factories always return the supplied spy. A fallback to itself would recurse.
      if (spy === original || ('mockName' in original && !('mockName' in spy))) {
        return original;
      }
      const edited = plan ? plan.edited() : edits!.get(original) === 'edited';
      // Reading an unmodified provider inside the callback consumes its own queue.
      const readProvider = edited || !plan?.initialized;
      // Vitest can report a different implementation after the provider consumes a queued return.
      const fallback = readProvider ? snapshotSpyDefault(original) : plan.fallback;
      // Private argument matches remain on the supplied spy. A cleared
      // callback must not reintroduce a match from the injected instance.
      const keepMatches = sameCustomization || readProvider;
      fallback(spy, match => keepMatches && (match || (readProvider && !changed())));
      const changed = spyChanged(spy)!;
      // Copies of an explicitly edited spy must also resolve to the injected spy.
      originals.set(spy, () => (!edited && (plan?.initialized || changed()) ? spy : original));
      replacements.set(original, spy);
      return spy;
    });
  };
  const setup = () => {
    if (!record) {
      return;
    }
    const { partial, spies } = record;
    // The rendered instance can itself supply a later useValue provider.
    partials.set(instance, record);
    applyStubOverrides(instance, partial, []);
    if (spies.size > 0) {
      isolate();
    }
    snapshotPartial(instance, partial);
  };
  const replay = () => {
    const edits = replayPartialEdits(seed, instance, members, replacements);
    if (edits.size > 0) {
      // Earlier callbacks can change the local copy. Start the next callback
      // with the injected edit, keeping one copy for all aliases of the spy.
      if (record && retained) {
        for (const [spy, plan] of record.spies) {
          if (plan.edited()) {
            replacements.delete(spy);
          }
        }
      }
      isolate(edits);
    }
  };
  const restore = () => {
    if (originals.size > 0) {
      visitProviderSpies(instance, spy => originals.get(spy)?.() ?? spy);
    }
  };
  return { setup, replay, restore };
};

export const beforeDeclarationOverrides = (source: unknown, instance: unknown) => {
  if (!funcIsMock(instance) || !hasDeclarationMetadata(source)) {
    return undefined;
  }
  snapshotMembers(instance, source);
  return () => {
    // An alias can expose this instance before the first direct TestBed lookup.
    rememberConstructed(instance);
    const partial = partials.get(instance);
    if (partial) {
      for (const [spy, plan] of partial.spies) {
        plan.initialized = plan.edited();
        plan.edited = spyChanged(spy)!;
      }
    }
  };
};

// The mock constructor already supplies its source. Only explicit injection records a seed.
export const resolveMockDeclaration = <T extends object>(source: unknown, result: T): T => {
  const entry = getNgMocksTestBed().ngMocksInjectedDeclarations?.get(source);
  if (!entry || result === entry.seed || result === entry.resolved) {
    return result;
  }

  // Angular created a fresh declaration-local instance. Replay the descriptors from the explicit
  // TestBed.inject seed so spy identities and ad-hoc overrides survive into the rendered instance.
  helperReplayInstance(entry.seed, result, entry.initial?.members);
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
