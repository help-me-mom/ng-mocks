import { NgModule } from '@angular/core';

import { flatten } from '../../common/core.helpers';
import coreReflectModuleResolve from '../../common/core.reflect.module-resolve';
import { readMockOf } from '../../common/func.get-source-of-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import {
  getModuleProviders,
  ModuleEntry,
  resolveImport,
  resolveModuleEntry,
} from '../../common/func.resolve-module-entry';
import { getActiveModule } from '../../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import {
  markProviderRecipe,
  markServiceProvider,
  omittedMultiProviders,
  ProviderRecipes,
  touchModuleToken,
} from '../../mock-module/mark-providers';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import { isForwardReference, trackDependencyList, trackValue } from '../../mock-service/helper.track-values';
import collectDeclarations from '../../resolve/collect-declarations';

import { NgMeta } from './types';
import { withActiveDeclaration } from './with-active-declaration';

type Entries = ModuleEntry[];

interface Host {
  token: unknown;
  overridden?: boolean;
  select: (overridden: boolean) => void;
}

interface Registration {
  imports: Registration[];
  loadImports?: () => void;
  providers: Entries;
  omittedMulti?: ReadonlySet<unknown>;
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

// A sibling can discard this path. Follow known imports first and preserve the original order if the path survives.
const collectImports = (group: Registration, entries: unknown[], visit: (imports: unknown[]) => void) => {
  const imports = flatten(entries);
  const known = imports.filter(entry => {
    if (isForwardReference(entry)) {
      return ngMocksUniverse.config.get('mockNgDefResolver').forwardRefs.has(entry);
    }
    const module = entry && typeof entry === 'object' ? helperExtractPropertyDescriptor(entry, 'ngModule') : undefined;
    return !module?.get && !isForwardReference(module?.value);
  });
  if (known.length !== imports.length) {
    group.loadImports = () => visit(imports);
  }
  visit(known);
};

// A shared wrapper contributes at each import, but its provider getter runs once.
const loadProviders = (active: Registration[], loaded: Map<NgModule, Registration>) => {
  let updated = false;
  for (const group of active) {
    const source = group.source;
    if (!source) {
      continue;
    }
    const previous = loaded.get(source);
    if (previous) {
      group.providers = previous.providers;
      group.omittedMulti = previous.omittedMulti;
    } else {
      const wrapper = group.native && !group.module;
      const providers = wrapper ? getModuleProviders(resolveModuleEntry(source)) : source.providers;
      group.providers = flatten(providers ?? []).map(entry => resolveModuleEntry(entry));
      group.omittedMulti = providers && omittedMultiProviders.get(providers);
      loaded.set(source, group);
      if (wrapper) {
        trackValue(source, ['providers']);
      }
      if (group.native && providers) {
        trackDependencyList(providers);
      }
    }
    group.source = undefined;
    updated = true;
  }
  return updated;
};

const resolveHosts = (groups: Registration[]) => {
  let active = orderRegistrations(groups);
  const loaded = new Map<NgModule, Registration>();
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
      let expanded = false;
      for (const group of active) {
        if (group.loadImports) {
          group.loadImports();
          group.loadImports = undefined;
          expanded = true;
        }
      }
      if (expanded) {
        active = orderRegistrations(groups);
        continue;
      }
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

const collectRegistrations = (imports: NgMeta['imports'], requested: ReadonlyMap<unknown, unknown>) => {
  const definitions: Map<unknown, { definition: NgModule; kept?: unknown }> =
    ngMocksUniverse.config.get('ngMocksModuleDefinitions');
  const modules = new Map<unknown, Registration>();
  const nativeModules = new Set<unknown>();
  const collect = (entries: unknown[]): Registration[] => {
    const groups: Registration[] = [];
    const trailing: Registration[] = [];
    for (const raw of flatten(entries)) {
      const { wrapper: entry, token: selected } = resolveModuleEntry(raw);
      if (entry) {
        const resolved = definitions.get(entry)?.definition;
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
      const generated = definitions.get(selected);
      const definition =
        generated?.definition ??
        (isNgDef(selected, 'm') ? getActiveModule(selected, coreReflectModuleResolve(selected)) : undefined);
      if (definition) {
        group.native = !generated;
        group.module = selected;
        group.source = definition;
        // A kept module can use a generated subclass. Its source still receives TestBed overrides.
        if (generated?.kept) {
          nativeModules.add(generated.kept);
        }
        // Dependency discovery skips conditional imports. Track the lists retained by this replacement.
        if (group.native) {
          nativeModules.add(selected);
          for (const list of [definition.imports, definition.exports]) {
            if (list) {
              trackDependencyList(list);
            }
          }
        }
        collectImports(group, [...(definition.imports ?? []), ...(definition.exports ?? [])], imports => {
          group.imports = collect(imports);
        });
        continue;
      }
      if (!isNgDef(selected, 'c')) {
        continue;
      }
      // Even an empty host can gain an import after a cached build.
      nativeModules.add(selected);
      const component = withActiveDeclaration(selected, collectDeclarations(selected).Component);
      if (!component.imports) {
        continue;
      }

      trackDependencyList(component.imports);
      collectImports(group, component.imports, imports => {
        // A separate mock leaves the original standalone imports intact.
        const target = ngMocksUniverse.getBuildDeclaration(selected) || selected;
        if (target !== selected) {
          group.imports = collect(imports);
          return;
        }
        const original = imports.map(entry => resolveModuleEntry(entry).value);
        const resolved = original.map(def => (ngMocksUniverse.isExcludedDef(def) ? undefined : resolveImport(def)));
        const active = resolved.filter(Boolean);
        if (ngMocksUniverse.touches.has(selected) || requested.has(selected)) {
          group.imports = collect(active);
          return;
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
      });
    }
    return [...groups, ...trailing];
  };
  // TestBed wrappers are requested registrations. Match them against the imported ones first.
  const modulesToVisit: unknown[] = [];
  for (const entry of imports) {
    modulesToVisit.push(isNgModuleDefWithProviders(entry) ? entry.ngModule : entry);
  }
  return { active: resolveHosts(collect(modulesToVisit)), definitions, nativeModules };
};

// MockBuilder resolves kept modules first, but Angular registers providers in the final import order.
export default (imports: NgMeta['imports'], requested: ReadonlyMap<unknown, unknown>) => {
  const { active, definitions, nativeModules } = collectRegistrations(imports, requested);
  const moduleProviders = new Set<object>();
  const recipes: ProviderRecipes = new Map();
  const owners = new Set<unknown>();
  const isKept = (module: unknown) => {
    const owner = definitions.get(module)?.kept;
    return !!owner && ngMocksUniverse.getResolution(owner) === 'keep';
  };
  // Follow imports of kept modules. A standalone host can also import the same module independently.
  const roots: Registration[] = [];
  for (const group of active) {
    if (group.module) {
      owners.add(definitions.get(group.module)?.kept ?? readMockOf(group.module) ?? group.module);
    }
    if (isKept(group.module)) {
      roots.push(group);
    }
  }
  const keptModules = new Set(orderRegistrations(roots));
  const kept = new Set<object>();
  const register = (entry: ModuleEntry, keep: boolean, wrapper = false) => {
    const { token, value } = entry;
    const recipe = markProviderRecipe(value, token, recipes, wrapper ? entry : undefined);
    // A configured module requests explicit factory dependencies. Class shorthand and
    // useClass without deps both retain the module's constructor policy.
    const direct = wrapper && recipe && (!('useClass' in value) || 'deps' in value);
    const replaced = requested.has(token) && !Array.isArray(requested.get(token));
    if (keep && !direct && !replaced && !ngMocksUniverse.getResolution(token)) {
      kept.add(recipe ?? value);
    }
  };
  const registerWrapper = (module: unknown, entry: ModuleEntry) => register(entry, isKept(module), true);
  const omittedMulti: Set<unknown> = ngMocksUniverse.config.get('ngMocksMulti');
  for (const group of active) {
    for (const token of group.omittedMulti ?? []) {
      omittedMulti.add(token);
    }
    if (group.native && group.module) {
      markServiceProvider(group.module, group.module);
    }
    // Nested ModuleWithProviders entries belong to the importing module. Direct wrappers are added later.
    const keep = keptModules.has(group) && (!group.module || !!definitions.get(group.module)?.kept);
    for (const entry of group.providers) {
      const { value, token } = entry;
      touchModuleToken(token);
      if (group.native) {
        markServiceProvider(value, token);
      }
      register(entry, keep);
      if (value && typeof value === 'object' && 'multi' in value) {
        moduleProviders.add(value);
      }
    }
  }
  return { moduleProviders, nativeModules, recipes, kept, owners, registerWrapper };
};
