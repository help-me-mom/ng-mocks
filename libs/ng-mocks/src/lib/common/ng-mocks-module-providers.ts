import { Injector, Provider, resolveForwardRef } from '@angular/core';

import { AnyDeclaration } from './core.types';
import { multiSources } from './func.resolve-module-entry';
import { noData, originalProvider, readData } from './func.resolve-provider';
import { observeTestBedProvider } from './ng-mocks-provider-aliases';
import { getGlobalState } from './ng-mocks-universe';

interface ProviderInjector extends Injector {
  records: Map<AnyDeclaration<unknown>, unknown>;
  processProvider(provider: Provider, ...args: unknown[]): void;
}

type Registrations = Map<unknown, object> & {
  lazy?: WeakMap<object, Provider>;
  multi?: WeakMap<object, Provider>;
};
const providers = getGlobalState('module:registeredProviders', () => new WeakMap<Injector, Registrations>());

// Angular keys each multi instance by the original recipe.
const observeRecipe = (provider: Provider, entries: Registrations): Provider => {
  if (!provider || typeof provider !== 'object') {
    return provider;
  }
  const entry = multiSources.get(provider);
  if (entry) {
    const source = originalProvider(entry.value);
    entries.multi ??= new WeakMap();
    const previous = entries.multi.get(source);
    if (previous && multiSources.get(previous)!.token === entry.token) {
      return previous;
    }
    entries.multi.set(source, provider);
    return provider;
  }
  if ('useValue' in provider || !('useClass' in provider || 'useExisting' in provider)) {
    return provider;
  }
  const source = originalProvider(provider);

  // An unset alias can fall back to the token's constructor. Let Angular select
  // the recipe and preserve the same key for each occurrence of a multi entry.
  const multi = 'multi' in provider && readData(source, 'multi');
  if (multi === noData || (multi && 'useExisting' in provider)) {
    entries.lazy ??= new WeakMap();
    let observed = entries.lazy.get(provider);
    if (!observed) {
      observed = observeTestBedProvider(provider);
      entries.lazy.set(provider, observed);
    }
    return observed;
  }
  return multi ? provider : observeTestBedProvider(provider);
};

// Record Angular's resolved key. A getter or forwardRef can return a different key later.
const register = (
  injector: ProviderInjector,
  process: ProviderInjector['processProvider'],
  provider: Provider,
  args: unknown[],
) => {
  let entries = providers.get(injector);
  if (!entries) {
    entries = new Map();
    providers.set(injector, entries);
  }
  provider = observeRecipe(provider, entries);
  const { records } = injector;
  const set = records.set;
  records.set = function (token, record) {
    entries.set(token, provider);
    return set.call(this, token, record);
  };
  try {
    process.call(injector, provider, ...args);
  } finally {
    delete (records as Partial<typeof records>).set;
  }
};

// A component or template can receive a separate Injector.create instance.
// Its registered keys belong to that injector even if it outlives TestBed.
export const registering = getGlobalState(
  'module:registration',
  () =>
    ({}) as {
      injector?: Injector;
      restore?: () => void;
    },
);

export const resetModuleProviders = () => {
  registering.restore?.();
  registering.restore = undefined;
};

// An independent NgModule can be created without any parent. Observe the
// injector itself so registration does not depend on a TestBed parent chain.
export const observeModuleProviders = (platform?: Injector) => {
  if (!platform) {
    return;
  }
  resetModuleProviders();
  const prototype: ProviderInjector = Object.getPrototypeOf(platform);
  const process = prototype.processProvider;
  /* istanbul ignore if: a custom platform injector can use another implementation */
  if (!process) {
    return;
  }
  const observe: ProviderInjector['processProvider'] = function (this: ProviderInjector, provider, ...args) {
    const previous = registering.injector;
    registering.injector = this;
    try {
      register(this, process, resolveForwardRef(provider), args);
    } finally {
      registering.injector = previous;
    }
  };
  prototype.processProvider = observe;
  registering.restore = () => {
    /* istanbul ignore else: preserve an external replacement of Angular's internal method */
    if (prototype.processProvider === observe) {
      prototype.processProvider = process;
    }
  };
};

// View Engine exposes the registered recipes directly on the compiled module.
interface ModuleProvider {
  token: AnyDeclaration<unknown>;
  flags: number;
  value: unknown;
  deps: Array<{ token: unknown }>;
}

interface StaticRecord {
  fn: unknown;
  token?: unknown;
  useNew: boolean;
  deps: Array<{ token: unknown }>;
}

export type StaticRecords = Map<unknown, StaticRecord | null>;

// View Engine uses the injector's own identity function for an existing provider.
// A value or factory hides its parent's class without constructing an instance.
/* istanbul ignore next: View Engine compatibility suites */
const getStaticProviders = (records: StaticRecords) => {
  const entries: Registrations = new Map();
  const identity = records.get(Injector)?.fn;
  for (const [provide, record] of records) {
    if (!record) {
      continue;
    }
    if (record.useNew) {
      entries.set(provide, { provide, useClass: record.fn });
    } else if (record.fn === identity && record.deps.length === 1) {
      entries.set(provide, { provide, useExisting: record.deps[0].token });
    } else {
      entries.set(provide, { provide, useFactory: record.fn });
    }
  }
  return entries;
};

interface LegacyInjector extends Injector {
  _def?: { providers: ModuleProvider[] };
  _r3Injector?: Injector;
  _records?: StaticRecords;
}

export const getRegisteredProviders = (injector: LegacyInjector) => {
  const cached = providers.get(injector);
  if (cached) {
    return cached;
  }
  /* istanbul ignore if: View Engine compatibility suites */
  if (injector._records) {
    providers.set(injector, getStaticProviders(injector._records));
  }
  /* istanbul ignore if: View Engine compatibility suites */
  if (injector._def) {
    const entries: Registrations = new Map();
    for (const { token, flags, value, deps } of injector._def.providers) {
      if (flags & 512) {
        entries.set(token, { provide: token, useClass: value });
      } else if (flags & 2048) {
        entries.set(token, { provide: token, useExisting: deps[0].token });
      } else if (flags & 1024) {
        entries.set(token, { provide: token, useFactory: value });
      } else {
        entries.set(token, { provide: token, useValue: value });
      }
    }
    providers.set(injector, entries);
  }
  /* istanbul ignore if: early Ivy exposes NgModuleRef as its injector */
  if (injector._r3Injector) {
    return providers.get(injector._r3Injector);
  }
  return providers.get(injector);
};
