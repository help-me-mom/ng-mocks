import {
  ExistingProvider,
  FactoryProvider,
  forwardRef,
  Injector,
  resolveForwardRef,
  StaticClassProvider,
} from '@angular/core';
import * as angularCore from '@angular/core';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { Type } from './core.types';
import { isForwardReference } from './func.extract-forward-ref';
import observeScope, { IvyScope } from './ng-mocks-ivy-scope';
import { getGlobalState } from './ng-mocks-universe';

// Each occurrence of a repeated node shares its definition but has a separate view.
// The same recipe can occupy both public and private slots on that node.
const createScope = () => new WeakMap<object, Map<object, Map<object, unknown>>>();
const regular = getGlobalState('providers:aliases', createScope);
const privateScope = getGlobalState('viewProviders:aliases', createScope);
const restorers = new Map<object, () => void>();

export const getResolvedAliases = (view: object | undefined, node: object, privateProvider: boolean) =>
  view && (privateProvider ? privateScope : regular).get(view)?.get(node);

// Ivy checks useValue by presence, then useFactory and useExisting by value.
// Leave getters for Angular to read. A factory invocation has no alias target.
export const getProviderAlias = (provider: object, resolved?: Map<object, unknown>) => {
  if ('useValue' in provider || helperExtractPropertyDescriptor(provider, 'useFactory')?.value) {
    return undefined;
  }
  if (resolved?.has(provider) && resolved.get(provider) === undefined) {
    return undefined;
  }
  const alias = helperExtractPropertyDescriptor(provider, 'useExisting');
  return alias?.get || alias?.value ? alias : undefined;
};

type AliasProvider = ExistingProvider & Partial<StaticClassProvider & FactoryProvider>;

const recordTarget = (aliases: typeof regular, provider: AliasProvider, target: unknown) => {
  const { _lView, _tNode }: { _lView: object; _tNode: object } = (angularCore as any).ɵɵdirectiveInject(Injector);
  const nodes = aliases.get(_lView) ?? new Map();
  const targets = nodes.get(_tNode) ?? new Map();
  targets.set(provider, target);
  nodes.set(_tNode, targets);
  aliases.set(_lView, nodes);
};

// Only Ivy's factory receives this copy. Preserve the receiver of provider getters.
const observeProvider = (provider: AliasProvider, aliases: typeof regular): AliasProvider => ({
  get provide() {
    return provider.provide;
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
    return (
      factory &&
      ((...args: unknown[]) => {
        recordTarget(aliases, provider, undefined);
        return factory.apply(provider, args);
      })
    );
  },
  get useExisting() {
    // Keep Angular's reads of the recipe separate from resolution in the node factory.
    const alias = provider.useExisting;
    return (
      alias &&
      forwardRef(() => {
        const target = resolveForwardRef(alias);
        recordTarget(aliases, provider, target);
        return target;
      })
    );
  },
});

const observeProviders = (providers: unknown[], scope: typeof regular): unknown[] => {
  let result = providers;
  for (let index = 0; index < providers.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(providers, index);
    const provider = descriptor && descriptor.value;
    let updated = provider;
    if (isForwardReference(provider)) {
      // Let Angular choose when to resolve the recipe, including a nested provider list.
      updated = forwardRef(() => {
        const recipe = resolveForwardRef(provider);
        return observeProviders([recipe], scope)[0];
      });
    } else if (Array.isArray(provider)) {
      updated = observeProviders(provider, scope);
    } else if (provider && typeof provider === 'object' && getProviderAlias(provider)) {
      updated = observeProvider(provider, scope);
    }
    if (updated !== provider) {
      if (result === providers) {
        result = providers.slice();
      }
      result[index] = updated;
    }
  }
  return result;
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
      const scope = key === 'viewProvidersResolver' ? privateScope : regular;
      // Apply TestBed's replacements before observing the remaining aliases.
      definition[key] = (def, process) =>
        original(def, providers => observeProviders(process ? process(providers) : providers, scope));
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
