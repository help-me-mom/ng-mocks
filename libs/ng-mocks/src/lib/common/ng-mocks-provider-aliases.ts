import {
  Component,
  ExistingProvider,
  FactoryProvider,
  forwardRef,
  Injector,
  resolveForwardRef,
  StaticClassProvider,
} from '@angular/core';
import * as angularCore from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { Type } from './core.types';
import { isForwardReference } from './func.extract-forward-ref';
import { forwardedFactories } from './func.resolve-provider';
import observeScope, { IvyScope, observeDynamicRoots } from './ng-mocks-ivy-scope';
import { getGlobalState } from './ng-mocks-universe';

// Each occurrence of a repeated node shares its definition but has a separate view.
// The same recipe can occupy both public and private slots on that node.
type Resolution = { useExisting: unknown } | { useFactory: unknown };
const createScope = () => new WeakMap<object, Map<object, Map<unknown, Resolution>>>();
const regular = getGlobalState('providers:aliases', createScope);
const privateScope = getGlobalState('viewProviders:aliases', createScope);
const registrations = () => new WeakMap<object, Map<unknown, Map<number, unknown[]>>>();
const observed = getGlobalState('providers:observed', registrations);
const observedViews = getGlobalState('viewProviders:observed', registrations);

// Ivy appends providers between the node injector and the directive slots.
// The same type can register different recipes at each occurrence in a template.
export const getObservedProviders = (template: object, type: unknown, view: boolean, start: number, end: number) => {
  const slots = (view ? observedViews : observed).get(template)?.get(type);
  if (slots) {
    for (let index = start; index <= end; index += 1) {
      const providers = slots.get(index);
      if (providers) {
        return providers;
      }
    }
  }
  return undefined;
};

const registerProviders = (type: unknown, providers: unknown[], view: boolean) => {
  const current = angularCore.ɵɵgetCurrentView() as unknown as { 1: object; length: number };
  const registry = view ? observedViews : observed;
  const owners = registry.get(current[1]) ?? new Map();
  const slots = owners.get(type) ?? new Map();
  slots.set(current.length, providers);
  owners.set(type, slots);
  registry.set(current[1], owners);
};

const restorers = new Map<object, () => void>();

export const getResolvedAliases = (view: object | undefined, node: object, privateProvider: boolean) =>
  view && (privateProvider ? privateScope : regular).get(view)?.get(node);

interface PendingAliases {
  view: object | undefined;
  targets: Map<object, { value: unknown }>;
}
const lookup = getGlobalState<{ current?: PendingAliases }>('providers:lookup', () => ({}));

// The injector can resolve a chain of aliases while comparing the child with its container.
// Share each proxy read with that injection only. A later lookup can see a different target.
export const withPendingAliases = (view: object | undefined, compare: () => boolean): boolean => {
  const previous = lookup.current;
  lookup.current = { view, targets: new Map() };
  try {
    return compare();
  } finally {
    lookup.current = previous;
  }
};

export const getStaticAliasTarget = (provider: object): unknown =>
  helperExtractPropertyDescriptor(provider, 'useExisting')?.value;

// Ivy checks useValue by presence, then useFactory and useExisting by value.
export const getProviderAlias = (provider: object, resolved?: Resolution): PropertyDescriptor | undefined => {
  // Angular checks the reference before resolving it. The resulting token can be an empty string.
  if (resolved) {
    return 'useExisting' in resolved ? { value: resolved.useExisting } : undefined;
  }
  // Consult only the pending alias being followed. Reading a getter or
  // resolving a forward reference remains Angular's responsibility.
  const original = getOriginalProvider(provider)?.provider;
  if (lookup.current && original && getStaticAliasTarget(original)) {
    const alias = { value: original.useExisting };
    lookup.current.targets.set(provider, alias);
    return alias;
  }
  if ('useValue' in provider || helperExtractPropertyDescriptor(provider, 'useFactory')?.value) {
    return undefined;
  }
  const alias = helperExtractPropertyDescriptor(provider, 'useExisting');
  return alias?.get || alias?.value ? alias : undefined;
};

type AliasProvider = Partial<ExistingProvider & StaticClassProvider & FactoryProvider>;

// A structural parent can register an alias before it creates the instance.
interface Registration {
  provider: AliasProvider;
  recipe?: 'useFactory' | 'useExisting';
  token?: unknown;
  useClass?: unknown;
  useExisting?: unknown;
  selected?: { useExisting?: unknown };
}
const originals = getGlobalState('providers:originals', () => new WeakMap<object, Registration>());
export const getOriginalProvider = (provider: unknown) => originals.get(provider as object);

// Angular selects the class when it builds the factory, before the first injection.
const observeType = <T>(registration: Registration, type: T) => {
  if (isForwardReference(type)) {
    return forwardRef(() => {
      const resolved = resolveForwardRef(type);
      registration.useClass = resolved;
      return resolved;
    });
  }
  registration.useClass = type;
  return type;
};

// Angular selects the alias target on its first injection. Keep that selection
// local to the injector without reading a getter or forward reference early.
export const observeTestBedProvider = (provider: AliasProvider, onAlias?: (target: unknown) => void) => {
  const registration: Registration = { provider };
  const observed = {
    get provide() {
      return provider.provide;
    },
    get multi() {
      return provider.multi;
    },
    get useFactory() {
      const factory = provider.useFactory;
      if (factory) {
        registration.recipe = 'useFactory';
      }
      return factory && ((...args: unknown[]) => Function.prototype.apply.call(factory, provider, args));
    },
    get useExisting() {
      if ('useExisting' in registration) {
        return registration.useExisting;
      }
      const alias = provider.useExisting;
      registration.recipe = alias ? 'useExisting' : undefined;
      return (
        alias &&
        forwardRef(() => {
          registration.useExisting = resolveForwardRef(alias);
          onAlias?.(registration.useExisting);
          return registration.useExisting;
        })
      );
    },
    get useClass() {
      return observeType(registration, provider.useClass);
    },
    get deps() {
      return provider.deps;
    },
  };
  originals.set(observed, registration);
  return observed;
};

const recordTarget = (aliases: typeof regular, token: unknown, resolution: Resolution) => {
  const { _lView, _tNode }: { _lView: object; _tNode: object } = (angularCore as any).ɵɵdirectiveInject(Injector);
  const nodes = aliases.get(_lView) ?? new Map();
  const targets = nodes.get(_tNode) ?? new Map();
  targets.set(token, resolution);
  nodes.set(_tNode, targets);
  aliases.set(_lView, nodes);
};

// Only Ivy's factory receives this copy. Preserve the receiver of provider getters.
const observeProvider = (provider: AliasProvider, aliases: typeof regular): AliasProvider => {
  // Angular reads the key during registration and can read it again for diagnostics.
  // Keep the first resolved key without invoking a getter or reference during lookup.
  const registration: Registration = { provider };
  let selectingClass = false;
  let reference: unknown;
  const observedProvider: AliasProvider = {
    get provide() {
      const key = provider.provide;
      if (isForwardReference(key)) {
        return forwardRef(() => {
          const resolved = resolveForwardRef(key);
          if (registration.token === undefined) {
            registration.token = resolved;
            reference = key;
          }
          return resolved;
        });
      }
      registration.token ??= key;
      return key;
    },
    get multi() {
      return provider.multi;
    },
    get useClass() {
      // Ivy reads the class again for diagnostics and destroy hooks.
      if (!selectingClass) {
        return provider.useClass;
      }
      selectingClass = false;
      return observeType(registration, provider.useClass);
    },
    get deps() {
      return provider.deps;
    },
    get useFactory() {
      const factory = provider.useFactory;
      // Registration selects a factory before Angular requests its instance.
      if (factory) {
        registration.recipe = 'useFactory';
        registration.selected ??= {};
      }
      return (
        factory &&
        ((...args: unknown[]) => {
          recordTarget(aliases, registration.token, { useFactory: factory });
          // A second node can register the same MockProvider under another key
          // before the first node requests its instance.
          const forwarded = forwardedFactories.get(factory);
          const create = forwarded && forwarded.token === reference ? forwarded.resolve(registration.token) : factory;
          return Function.prototype.apply.call(create, provider, args);
        })
      );
    },
    get useExisting() {
      // Repeated views share the registered recipe but resolve the target independently.
      const current = lookup.current;
      const pending = current?.targets.get(observedProvider);
      const alias = pending && current!.view === angularCore.ɵɵgetCurrentView() ? pending.value : provider.useExisting;
      // Ivy reads the target again at injection. Even a matching data descriptor
      // can become stale when a proxy supplies the live value.
      if (!registration.selected) {
        selectingClass = !alias;
        registration.recipe = alias ? 'useExisting' : undefined;
        registration.selected = alias ? observedProvider : {};
      }
      return (
        alias &&
        forwardRef(() => {
          const target = resolveForwardRef(alias);
          recordTarget(aliases, registration.token, { useExisting: target });
          return target;
        })
      );
    },
  };
  // Ivy distinguishes a missing useValue from an explicit undefined.
  if ('useValue' in provider) {
    Object.defineProperty(observedProvider, 'useValue', { enumerable: true, get: () => provider.useValue });
    // Keep a value recipe's own enumerable keys when Angular inspects it.
    for (const key of ['multi', 'useClass', 'deps', 'useFactory', 'useExisting']) {
      if (!(key in provider)) {
        Object.defineProperty(observedProvider, key, { enumerable: false });
      }
    }
  }
  originals.set(observedProvider, registration);
  return observedProvider;
};

const observeProviders = (providers: unknown[], scope: typeof regular): unknown[] => {
  const result: unknown[] = [];
  for (let index = 0; index < providers.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(providers, index);
    const getter = descriptor?.get;
    // A proxy can return a different recipe from the one in its descriptor.
    const provider = getter ? undefined : providers[index];
    let updated = provider;
    if (getter || isForwardReference(provider)) {
      // Ivy resolves the recipe before the injector creates its alias. Keep that
      // recipe for structural parents without reading the original list again.
      updated = forwardRef(() => {
        const recipe = resolveForwardRef(getter ? providers[index] : provider);
        result[index] = observeProviders([recipe], scope)[0];
        return result[index];
      });
    } else if (Array.isArray(provider)) {
      updated = observeProviders(provider, scope);
    } else if (provider && typeof provider === 'object') {
      // An ordinary value recipe can replace an alias through a proxied key.
      updated = observeProvider(provider, scope);
    }
    result.push(updated);
  }
  return result;
};

// Earlier Ivy compiles both lists into one resolver and passes only the public
// list through its processing hook. Let Angular rebuild that resolver with the
// observed private recipes from TestBed's active component metadata.
const getCombinedResolver = (definition: IvyScope) => {
  if (definition.viewProvidersResolver || !('template' in definition)) {
    return undefined;
  }
  const testBed = getTestBed() as unknown as {
    _compiler: { resolvers: { component: { resolve(type: Type<unknown>): Component | null } } };
  };
  const meta = testBed._compiler.resolvers.component.resolve(definition.type);
  if (!meta?.viewProviders?.length) {
    return undefined;
  }
  const providers = observeProviders(meta.viewProviders, privateScope);
  const combined: Partial<IvyScope> = {};
  const { ɵɵProvidersFeature } = angularCore as unknown as {
    ɵɵProvidersFeature(regular: unknown[], view: unknown[]): (def: Partial<IvyScope>) => void;
  };
  ɵɵProvidersFeature(meta.providers ?? [], providers)(combined);
  registerProviders(definition.type, providers, true);
  // With separate hooks and no public metadata, preserve the original public resolver.
  return combined.viewProvidersResolver && !meta.providers ? undefined : combined.providersResolver;
};

const observeDefinition = (definition: IvyScope) => {
  if (restorers.has(definition)) {
    return;
  }
  const restore: Array<() => void> = [];
  restorers.set(definition, () => {
    for (const reset of restore) {
      reset();
    }
  });
  observeScope(definition, observeDefinition, restore);
  for (const key of ['providersResolver', 'viewProvidersResolver'] as const) {
    const original = definition[key];
    if (original) {
      const view = key === 'viewProvidersResolver';
      const scope = view ? privateScope : regular;
      // Apply TestBed's replacements before observing the remaining aliases.
      definition[key] = (def, process) => {
        const resolve = getCombinedResolver(definition) ?? original;
        return resolve(def, providers => {
          const active = observeProviders(process ? process(providers) : providers, scope);
          registerProviders(definition.type, active, view);
          return active;
        });
      };
      restore.push(() => {
        definition[key] = original;
      });
    }
  }
};

export const observeRootAliases = () => observeDynamicRoots(observeDefinition, restorers);

export const observeAliases = (type: Type<unknown>): void => {
  const key = Object.prototype.hasOwnProperty.call(type, 'ɵcmp') ? 'ɵcmp' : 'ɵdir';
  const descriptor = Object.getOwnPropertyDescriptor(type, key);
  if (descriptor?.value) {
    observeDefinition(descriptor.value);
  } else if (descriptor?.configurable && descriptor.get && !restorers.has(descriptor.get)) {
    // Let Angular compile lazy definitions on its first read.
    const read = descriptor.get;
    const restore = () => {
      if (Object.prototype.hasOwnProperty.call(type, key) && Object.getOwnPropertyDescriptor(type, key)!.get === get) {
        Object.defineProperty(type, key, descriptor);
      }
    };
    const get = function (this: unknown) {
      const definition = read.call(this);
      restore();
      observeDefinition(definition);
      return definition;
    };
    restorers.set(get, restore);
    Object.defineProperty(type, key, { ...descriptor, get });
  }
};

export const resetAliases = (): void => {
  for (const restore of restorers.values()) {
    restore();
  }
  restorers.clear();
};
