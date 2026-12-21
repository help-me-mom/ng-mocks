import { NgModule } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { Type } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import { resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getActiveComponent, getActiveModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { resolveMockModule } from '../mock-module/mock-module';
import collectDeclarations from '../resolve/collect-declarations';

// Follow the selected class without reading a wrapper's providers.
const getImport = (input: unknown) => {
  const { token } = resolveModuleEntry(input);
  if (ngMocksUniverse.isExcludedDef(token)) {
    return undefined;
  }
  const selected =
    ngMocksUniverse.getResolution(token) === 'replace' ? ngMocksUniverse.getBuildDeclaration(token) : token;
  return isNgDef(selected, 'm') || (isNgDef(selected, 'c') && isStandalone(selected)) ? selected : undefined;
};

const collectRoots = (choices: ReadonlyMap<unknown, string>, optional: ReadonlyMap<unknown, unknown>) => {
  const declarations = new Set<unknown>();
  const direct = new Set<Type<unknown>>();
  const pending = new Set<Type<unknown>>();
  for (const [input, choice] of choices) {
    if (choice === 'exclude' || optional.has(input)) {
      continue;
    }
    if (choice === 'mock' && isNgDef(input, 'm')) {
      direct.add(input);
    } else if (typeof input === 'function' || (input && typeof input === 'object' && 'ngModule' in input)) {
      const selected = getImport(input);
      if (selected) {
        pending.add(selected);
      } else if (isNgDef(input, 'c') || isNgDef(input, 'd') || isNgDef(input, 'p')) {
        declarations.add(input);
      }
    }
  }
  return { declarations, direct, pending };
};

type SharedImports = Map<Type<unknown>, { exportAll?: boolean; __ngMocksExports?: Set<unknown> }>;

interface KeptExports {
  exported: Set<unknown>;
  expose: Set<unknown>;
  owners: Set<unknown>;
}

// A standalone consumer cannot re-export its imports. Import a retained
// declaration's owner directly, then request only the missing exports.
const collectKeptExports = (source: Type<unknown>, module: NgModule, requested: Set<unknown>, kept: KeptExports) => {
  kept.owners.add(source);
  for (const input of flatten(module.exports ?? [])) {
    kept.exported.add(resolveModuleEntry(input).token);
  }
  for (const token of requested) {
    if (!kept.exported.has(token)) {
      kept.expose.add(token);
    }
  }
};

const collectOwner = (
  source: Type<unknown>,
  module: NgModule,
  declarations: Set<unknown>,
  choices: ReadonlyMap<unknown, string>,
  shared: SharedImports,
  kept?: KeptExports,
) => {
  const requested = new Set<unknown>();
  let mock = false;
  for (const input of flatten(module.declarations ?? [])) {
    const { token } = resolveModuleEntry(input);
    if (declarations.has(token)) {
      requested.add(token);
      mock ||= choices.get(token) === 'mock';
    }
  }
  if (requested.size === 0) {
    return;
  }
  if (kept && (!mock || choices.get(source) === 'keep')) {
    collectKeptExports(source, module, requested, kept);
  } else {
    shared.set(source, { __ngMocksExports: requested });
  }
};

// A direct module can also occur in a wrapper, an import or a re-export.
export const collectSharedImports = (
  choices: ReadonlyMap<unknown, string>,
  optional: ReadonlyMap<unknown, unknown>,
  keptExports: KeptExports,
) => {
  const { declarations, direct, pending } = collectRoots(choices, optional);
  const shared: SharedImports = new Map();
  if (declarations.size === 0 && (direct.size === 0 || (direct.size === 1 && pending.size === 0))) {
    return shared;
  }

  for (const source of direct) {
    // A wrapper can precede its bare module.
    if (pending.has(source)) {
      shared.set(source, { exportAll: true });
    }
    pending.add(source);
  }
  const retained = new Set<Type<unknown>>();
  const queue = [...pending];
  for (let index = 0; index < queue.length; index += 1) {
    const source = queue[index];
    const meta = collectDeclarations(source);
    const kept = choices.get(source) === 'keep' || retained.has(source);
    const module = meta.NgModule && (kept ? getActiveModule(source, meta.NgModule) : meta.NgModule);
    const component = meta.Component && (kept ? getActiveComponent(source, meta.Component) : meta.Component);
    // View Engine rejects a declaration owned by both TestBed and an imported module.
    if (declarations.size > 0 && module && !direct.has(source)) {
      collectOwner(source, module, declarations, choices, shared, kept ? keptExports : undefined);
    }
    for (const input of flatten([module?.imports ?? component?.imports ?? [], module?.exports ?? []])) {
      const selected = getImport(input);
      if (selected) {
        if (direct.has(selected)) {
          shared.set(selected, { exportAll: true });
        }
        if (kept && !choices.has(selected)) {
          retained.add(selected);
        }
        if (!pending.has(selected)) {
          pending.add(selected);
          queue.push(selected);
        }
      }
    }
  }
  return shared;
};

const saveEntry = (store: Map<unknown, unknown>, source: Type<unknown>) => {
  if (!store.has(source)) {
    return () => store.delete(source);
  }
  const value = store.get(source);
  return () => store.set(source, value);
};

// Expose the private declarations of bare modules only for this guts request.
export const withSharedImports = (
  shared: SharedImports,
  resolver: CoreDefStack<unknown, unknown>,
  skip: Set<unknown>,
  resolve: () => void,
) => {
  if (shared.size === 0) {
    return resolve();
  }
  const { config, cacheDeclarations } = ngMocksUniverse;
  const restore = [];
  try {
    for (const [source, options] of shared) {
      restore.push(saveEntry(config, source), saveEntry(cacheDeclarations, source));
      cacheDeclarations.delete(source);
      config.set(source, { ...config.get(source), ...options });
      // Only the shared module declares these classes, including kept declarations.
      for (const input of flatten(collectDeclarations(source).NgModule.declarations ?? [])) {
        const { token } = resolveModuleEntry(input);
        skip.add(token);
        if (ngMocksUniverse.getResolution(token) === 'keep') {
          resolver.set(token, token);
        }
      }
    }
    for (const [source, options] of shared) {
      const selected = resolveMockModule(source, resolver);
      if (selected !== source) {
        // TestBed can rebuild the selected class alongside a real import.
        selected.prototype.__ngMocksConfig.config = options;
      }
    }
    resolve();
  } finally {
    for (const reset of restore) {
      reset();
    }
  }
};
