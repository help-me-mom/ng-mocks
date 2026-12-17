import { ExistingProvider, forwardRef, Injector, resolveForwardRef } from '@angular/core';
import * as angularCore from '@angular/core';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { Type } from './core.types';
import { getGlobalState } from './ng-mocks-universe';

type Resolver = (definition: object, process?: (providers: unknown[]) => unknown[]) => void;
interface Definition {
  providersResolver?: Resolver;
  viewProvidersResolver?: Resolver;
}

// Each occurrence of a repeated node shares its definition but has a separate view.
const aliases = getGlobalState('providers:aliases', () => new WeakMap<object, Map<object, Map<unknown, unknown>>>());
const restorers = new Map<object, () => void>();

export const isForwardReference = (token: unknown): token is () => unknown =>
  typeof token === 'function' && Object.getOwnPropertyDescriptor(token, '__forward_ref__')?.value === forwardRef;

export const getResolvedAlias = (view: object | undefined, node: object, provider: unknown) =>
  view && aliases.get(view)?.get(node)?.get(provider);

// Only Ivy's factory receives this copy. Preserve the receiver of provider getters.
const observeProvider = (provider: ExistingProvider): ExistingProvider => ({
  get provide() {
    return provider.provide;
  },
  get multi() {
    return provider.multi;
  },
  get useExisting() {
    // Keep Angular's reads of the recipe separate from resolution in the node factory.
    const alias = provider.useExisting;
    return (
      alias &&
      forwardRef(() => {
        const target = resolveForwardRef(alias);
        const { _lView, _tNode }: { _lView: object; _tNode: object } = (angularCore as any).ɵɵdirectiveInject(Injector);
        const nodes = aliases.get(_lView) ?? new Map();
        const targets = nodes.get(_tNode) ?? new Map();
        targets.set(provider, target);
        nodes.set(_tNode, targets);
        aliases.set(_lView, nodes);
        return target;
      })
    );
  },
});

const observeProviders = (providers: unknown[]): unknown[] => {
  let result = providers;
  for (let index = 0; index < providers.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(providers, index);
    const provider = descriptor && descriptor.value;
    if (!provider || typeof provider !== 'object') {
      continue;
    }
    let updated = provider;
    if (Array.isArray(provider)) {
      updated = observeProviders(provider);
    } else {
      const alias = helperExtractPropertyDescriptor(provider, 'useExisting');
      if (alias && (alias.get || isForwardReference(alias.value))) {
        updated = observeProvider(provider);
      }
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

const observeDefinition = (definition: Definition) => {
  if ((!definition.providersResolver && !definition.viewProvidersResolver) || restorers.has(definition)) {
    return;
  }
  const restore: Array<() => void> = [];
  for (const key of ['providersResolver', 'viewProvidersResolver'] as const) {
    const original = definition[key];
    if (original) {
      // Apply TestBed's replacements before observing the remaining aliases.
      definition[key] = (def, process) =>
        original(def, providers => observeProviders(process ? process(providers) : providers));
      restore.push(() => {
        definition[key] = original;
      });
    }
  }
  restorers.set(definition, () => {
    for (const reset of restore) {
      reset();
    }
  });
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
