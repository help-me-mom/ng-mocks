import { NgModule } from '@angular/core';

import { flatten } from '../../common/core.helpers';
import { AnyDeclaration } from '../../common/core.types';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import funcGetType from '../../common/func.get-type';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import {
  markProviderRecipe,
  markServiceProvider,
  ProviderRecipes,
  touchModuleToken,
} from '../../mock-module/mark-providers';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import { trackDependencyList, trackValue } from '../../mock-service/helper.replace-with-mocks';
import collectDeclarations from '../../resolve/collect-declarations';

import { resolveImport } from './init-module';
import { NgMeta } from './types';

// Reuse the forward references already resolved during dependency discovery.
export const resolveModuleEntry = (entry: unknown) => {
  const resolved: Map<unknown, { value: object; token: AnyDeclaration<unknown> }> =
    ngMocksUniverse.config.get('ngMocksModuleEntries');
  let registration = resolved.get(entry);
  if (!registration) {
    const value = funcExtractForwardRef(entry);
    registration = resolved.get(value) ?? { value, token: funcGetType(value) };
    resolved.set(entry, registration);
  }
  return registration;
};

type Entries = Array<ReturnType<typeof resolveModuleEntry>>;

interface Host {
  token: unknown;
  overridden?: boolean;
  select: (overridden: boolean) => void;
}

interface Registration {
  imports: Registration[];
  providers: Entries;
  native?: boolean;
  module?: unknown;
  source?: NgModule;
  host?: Host;
}

// A module contributes once, at its first active occurrence. Each wrapper contributes separately.
const orderRegistrations = (groups: Registration[]) => {
  const visited = new Set<Registration>();
  const ordered: Registration[] = [];
  const visit = (entries: Registration[]) => {
    for (const group of entries) {
      if (!visited.has(group)) {
        visited.add(group);
        visit(group.imports);
        ordered.push(group);
      }
    }
  };
  visit(groups);
  return ordered;
};

// Inspect the static tokens first. A sibling can discard a module before its forward references or getters run.
const addStaticTokens = (source: NgModule, tokens: Set<unknown>) => {
  const providers: unknown[] = helperExtractPropertyDescriptor(source, 'providers')?.value ?? [];
  for (const provider of flatten(providers)) {
    const descriptor =
      provider && typeof provider === 'object' ? helperExtractPropertyDescriptor(provider, 'provide') : undefined;
    tokens.add(descriptor ? descriptor.value : provider);
  }
};

// A shared wrapper contributes at each import, but its provider getter runs once.
const loadProviders = (active: Registration[], loaded: Map<NgModule, Entries>) => {
  let updated = false;
  for (const group of active) {
    const source = group.source;
    if (!source) {
      continue;
    }
    let entries = loaded.get(source);
    if (!entries) {
      const providers = source.providers;
      entries = flatten(providers ?? []).map(resolveModuleEntry);
      loaded.set(source, entries);
      if (group.native && !group.module) {
        trackValue(source, ['providers']);
      }
      if (group.native && providers) {
        trackDependencyList(providers);
      }
    }
    group.providers = entries;
    group.source = undefined;
    updated = true;
  }
  return updated;
};

const resolveHosts = (groups: Registration[]) => {
  let active = orderRegistrations(groups);
  const loaded = new Map<NgModule, Entries>();
  loadProviders(active, loaded);
  const known = new Set<Host>();
  const seen = new Set<string>();
  for (;;) {
    // A later registration can remove an import that supplied an earlier host.
    // Recompute visibility from the active branches before reading conditional getters.
    const tokens = new Set<unknown>();
    const hosts: Host[] = [];
    for (const group of active) {
      if (group.host) {
        known.add(group.host);
        hosts.push(group.host);
      }
      if (group.source) {
        addStaticTokens(group.source, tokens);
      }
      for (const entry of group.providers) {
        tokens.add(entry.token);
      }
    }
    const changed = hosts.filter(host => host.overridden !== undefined && host.overridden !== tokens.has(host.token));
    if (changed.length > 0) {
      // A module can register its own host. Stop if the same choices would repeat.
      const state = loaded.size + ':' + [...known].map(host => String(host.overridden)).join(',');
      if (seen.has(state)) {
        loadProviders(active, loaded);
        return active;
      }
      seen.add(state);
    } else {
      if (loadProviders(active, loaded)) {
        continue;
      }
      for (const host of hosts) {
        if (host.overridden === undefined) {
          changed.push(host);
        }
      }
      if (changed.length === 0) {
        return active;
      }
    }
    for (const host of changed) {
      host.overridden = tokens.has(host.token);
      host.select(host.overridden);
    }
    active = orderRegistrations(groups);
  }
};

// MockBuilder resolves kept modules first, but Angular registers providers in the final import order.
export default (imports: NgMeta['imports'], requested: ReadonlyMap<unknown, unknown>) => {
  const definitions: Map<unknown, NgModule> = ngMocksUniverse.config.get('ngMocksModuleDefinitions');
  const modules = new Map<unknown, Registration>();
  const collect = (entries: unknown[]): Registration[] => {
    const groups: Registration[] = [];
    const trailing: Registration[] = [];
    for (const raw of flatten(entries)) {
      const { value: entry, token: selected } = resolveModuleEntry(raw);
      if (isNgModuleDefWithProviders(entry)) {
        const resolved = definitions.get(entry);
        trailing.push({ imports: [], providers: [], native: !resolved, source: resolved ?? entry });
      }
      const previous = modules.get(selected);
      if (previous) {
        groups.push(previous);
        continue;
      }
      const group: Registration = { imports: [], providers: [] };
      modules.set(selected, group);
      groups.push(group);
      const definition = definitions.get(selected) ?? collectDeclarations(selected).NgModule;
      if (definition) {
        group.native = !definitions.has(selected);
        group.module = selected;
        group.source = definition;
        // Dependency discovery skips conditional imports. Track the lists retained by this replacement.
        if (group.native) {
          for (const list of [definition.imports, definition.exports]) {
            if (list) {
              trackDependencyList(list);
            }
          }
        }
        group.imports = collect([...(definition.imports ?? []), ...(definition.exports ?? [])]);
        continue;
      }
      const component = collectDeclarations(selected).Component;
      if (!component?.imports) {
        continue;
      }

      // A separate mock leaves the original standalone imports intact.
      trackDependencyList(component.imports);
      const target = ngMocksUniverse.getBuildDeclaration(selected) || selected;
      if (target !== selected) {
        group.imports = collect(component.imports);
        continue;
      }
      const original = flatten(component.imports).map(entry => resolveModuleEntry(entry).value);
      const resolved = original.map(def => (ngMocksUniverse.isExcludedDef(def) ? undefined : resolveImport(def)));
      const active = resolved.filter(Boolean);
      if (ngMocksUniverse.touches.has(selected) || requested.has(selected)) {
        group.imports = collect(active);
        continue;
      }

      // Initially follow only imports shared by both choices. Other branches can register the host.
      const fixed = original.filter((def, index) => def === resolved[index]);
      group.imports = collect(fixed);
      if (fixed.length !== original.length) {
        group.host = {
          token: selected,
          select: overridden => {
            group.imports = collect(overridden ? active : original);
          },
        };
      }
    }
    return [...groups, ...trailing];
  };
  // TestBed wrappers are requested registrations. Match them against the imported ones first.
  const groups = collect(imports.map(entry => (isNgModuleDefWithProviders(entry) ? entry.ngModule : entry)));
  const moduleProviders = new Set<object>();
  const recipes: ProviderRecipes = new Map();
  for (const group of resolveHosts(groups)) {
    if (group.native && group.module) {
      markServiceProvider(group.module, group.module);
    }
    for (const { value, token } of group.providers) {
      touchModuleToken(token);
      if (group.native) {
        markServiceProvider(value, token);
      }
      markProviderRecipe(value, token, recipes);
      if (value && typeof value === 'object' && 'multi' in value) {
        moduleProviders.add(value);
      }
    }
  }
  return { moduleProviders, recipes };
};
