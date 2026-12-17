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
import observeScope, { IvyScope } from './ng-mocks-ivy-scope';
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

// Ivy checks useValue by presence, then useFactory and useExisting by value.
export const getProviderAlias = (provider: object, resolved?: Resolution): PropertyDescriptor | undefined => {
  // Angular checks the reference before resolving it. The resulting token can be an empty string.
  if (resolved) {
    return 'useExisting' in resolved ? { value: resolved.useExisting } : undefined;
  }
  if ('useValue' in provider || helperExtractPropertyDescriptor(provider, 'useFactory')?.value) {
    return undefined;
  }
  const alias = helperExtractPropertyDescriptor(provider, 'useExisting');
  return alias?.get || alias?.value ? alias : undefined;
};

type AliasProvider = ExistingProvider & Partial<StaticClassProvider & FactoryProvider>;

// Inspect the original descriptors when a structural parent has not created its alias yet.
interface Registration {
  provider: AliasProvider;
  token?: unknown;
  nonAlias?: boolean;
}
const originals = getGlobalState('providers:originals', () => new WeakMap<object, Registration>());
export const getOriginalProvider = (provider: unknown) => originals.get(provider as object);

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
  const observedProvider: AliasProvider = {
    get provide() {
      const key = provider.provide;
      if (isForwardReference(key)) {
        return forwardRef(() => {
          const resolved = resolveForwardRef(key);
          registration.token ??= resolved;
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
      return provider.useClass;
    },
    get deps() {
      return provider.deps;
    },
    get useFactory() {
      const factory = provider.useFactory;
      // Registration selects a factory before Angular requests its instance.
      if (factory) {
        registration.nonAlias ??= true;
      }
      return (
        factory &&
        ((...args: unknown[]) => {
          recordTarget(aliases, registration.token, { useFactory: factory });
          return factory.apply(provider, args);
        })
      );
    },
    get useExisting() {
      // Keep Angular's reads of the recipe separate from resolution in the node factory.
      const alias = provider.useExisting;
      // An unset alias falls through to a class. Ivy also reads useClass for
      // destroy hooks even when it selected the alias.
      registration.nonAlias ??= !alias;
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
  }
  originals.set(observedProvider, registration);
  return observedProvider;
};

// A dynamic key can replace an earlier alias without instantiating the new provider.
const needsObservation = (provider: object) => {
  const key = helperExtractPropertyDescriptor(provider, 'provide');
  return key?.get || isForwardReference(key?.value) || getProviderAlias(provider);
};

const observeProviders = (providers: unknown[], scope: typeof regular): unknown[] => {
  let result = providers;
  for (let index = 0; index < providers.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(providers, index);
    const provider = descriptor && descriptor.value;
    let updated = provider;
    if ((descriptor && descriptor.get) || isForwardReference(provider)) {
      // Ivy resolves the recipe before the injector creates its alias. Keep that
      // recipe for structural parents without reading the original list again.
      updated = forwardRef(() => {
        const recipe = resolveForwardRef(providers[index]);
        result[index] = observeProviders([recipe], scope)[0];
        return result[index];
      });
    } else if (Array.isArray(provider)) {
      updated = observeProviders(provider, scope);
    } else if (provider && typeof provider === 'object' && needsObservation(provider)) {
      updated = observeProvider(provider, scope);
    }
    if (updated !== provider && result === providers) {
      result = providers.slice(0, index);
    }
    if (result !== providers) {
      result[index] = updated;
    }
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
  if (providers === meta.viewProviders) {
    return undefined;
  }
  const combined: Partial<IvyScope> = {};
  const { ɵɵProvidersFeature } = angularCore as unknown as {
    ɵɵProvidersFeature(regular: unknown[], view: unknown[]): (def: Partial<IvyScope>) => void;
  };
  ɵɵProvidersFeature(meta.providers ?? [], providers)(combined);
  registerProviders(definition.type, providers, true);
  return combined.providersResolver;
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
