import { Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { resolveForwardRef } from '../common/func.extract-forward-ref';
import funcResolveProvider from '../common/func.resolve-provider';
import ngMocksUniverse from '../common/ng-mocks-universe';

const applyDefaults = (keep: Set<any>, mock: any[], exclude: Set<any>, optional: Map<any, any>): void => {
  for (const k of ngMocksUniverse.getDefaults().keys()) {
    const v = ngMocksUniverse.getBuildDeclaration(k);
    if (keep.has(k) || mock.indexOf(k) !== -1 || exclude.has(k)) {
      continue;
    }
    optional.set(k, v);

    if (v === null) {
      exclude.add(k);
    } else if (v === undefined) {
      mock.push(k);
    } else if (k === v) {
      keep.add(k);
    }
  }
};

export const getGutsInputs = (protoKeep: unknown, protoMock: unknown, protoExclude: unknown) => {
  const resolver = new CoreDefStack();
  const resolved = new Map<object, object>();
  const reference = (entry: unknown) => resolveForwardRef(entry, resolver.forwardRefs);
  const provider = (entry: unknown) => funcResolveProvider(entry, resolved, resolver.forwardRefs);
  const keepOrder = [];
  for (const input of flatten(protoKeep ?? [])) {
    keepOrder.push(reference(input));
  }
  const keep = new Set(keepOrder);
  const mock = [];
  const seen = new Set();
  for (const input of flatten(protoMock ?? [])) {
    const def = provider(input);
    if (def && typeof def === 'object' && 'provide' in def) {
      // Each recipe counts. A later bare class can override this recipe again.
      seen.delete(def.provide);
      mock.push(def);
    } else if (!seen.has(def) || (def && typeof def === 'object' && 'ngModule' in def)) {
      seen.add(def);
      mock.push(def);
    }
  }
  const exclude = new Set();
  for (const input of flatten(protoExclude ?? [])) {
    exclude.add(reference(input));
  }
  const optional = new Map();
  applyDefaults(keep, mock, exclude, optional);

  return { keep, keepOrder, mock, exclude, optional, resolveProvider: provider, resolver };
};

// Repeated recipes are registrations. Only the last bare class can win over
// an intervening recipe. Checking the class itself leaves recipe getters lazy.
export const appendKeptProviders = (
  selected: Provider[],
  fallback: ReadonlySet<Provider>,
  order: readonly Provider[],
  late?: Map<Provider, Provider>,
) => {
  const last = new Map<Provider, number>();
  for (let index = 0; index < order.length; index += 1) {
    if (typeof order[index] === 'function') {
      last.set(order[index], index);
    }
  }
  for (let index = 0; index < order.length; index += 1) {
    const input = order[index];
    if (fallback.has(input) && (!last.has(input) || last.get(input) === index)) {
      // Keep each class at its original position until the import keys are known.
      if (late && typeof input === 'function') {
        const slot: Provider[] = [];
        late.set(slot, input);
        selected.push(slot);
      } else {
        selected.push(input);
      }
    }
  }
  // A class-only fallback must leave the public provider list empty.
  if (late?.size === selected.length) {
    selected.length = 0;
  }
};
