import { NgModule } from '@angular/core';
import { MetadataOverride } from '@angular/core/testing';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import { resolveModuleEntry } from './func.resolve-module-entry';
import { getGlobalState } from './ng-mocks-universe';

// Older Angular versions also register entry components on the module.
type ModuleMetadata = NgModule & { entryComponents?: unknown[] };
const moduleLists = [
  'providers',
  'imports',
  'exports',
  'declarations',
  'bootstrap',
  'entryComponents',
  'schemas',
] as const;
type ModuleList = (typeof moduleLists)[number];
type Queue = Array<[string, MetadataOverride<ModuleMetadata>]>;

// Two different wrappers can become equal after a provider is excluded.
// Match later removals against the original list and install the surviving resolved entries.
export type ModuleEntries = Array<[unknown, unknown]>;
export const moduleEntries = getGlobalState('module:entries', () => new WeakMap<object, ModuleEntries>());

export const getModuleLists = (active: ModuleMetadata) => {
  const lists = new Map<ModuleList, ModuleEntries>();
  for (const key of moduleLists) {
    const list = active[key];
    const entries = list && moduleEntries.get(list);
    if (entries) {
      lists.set(key, entries);
    }
  }
  return lists;
};

export const updateModuleLists = (
  lists: ReturnType<typeof getModuleLists>,
  override: MetadataOverride<ModuleMetadata>,
  active: MetadataOverride<ModuleMetadata>,
) => {
  const corrected: Record<string, unknown[]> = {};
  for (const [field, entries] of lists) {
    if (override.set && field in override.set) {
      lists.delete(field);
      continue;
    }
    const removed = matchRemoval(override.remove?.[field]);
    const next: ModuleEntries = [];
    const retained = [];
    for (const pair of entries) {
      if (!removed?.(pair[0])) {
        next.push(pair);
        retained.push(pair[1]);
      }
    }
    const added = override.add?.[field] ?? [];
    for (let index = 0; index < added.length; index += 1) {
      const selected = active.add![field]![index];
      next.push([added[index], selected]);
      retained.push(selected);
    }
    lists.set(field, next);
    if (removed) {
      corrected[field] = retained;
    }
  }
  return Object.keys(corrected).length > 0 ? corrected : undefined;
};

// A set replaces the entire list, including any earlier additions.
const moduleListChange = (queue: Queue, field: ModuleList) => {
  let merged = false;
  for (const [, { set, remove, add }] of queue) {
    if (set && field in set) {
      return 'set';
    }
    merged ||= !!(remove?.[field] || add?.[field]);
  }
  return merged ? 'merge' : undefined;
};

export const isModuleList = (field: string): field is ModuleList =>
  (moduleLists as readonly string[]).indexOf(field) !== -1;

// Compare whole entries as TestBed does, including copies of a wrapper or group.
const createEntryKey = () => {
  const references = new Map<unknown, number>();
  return (entry: unknown) => {
    // A token with a factory references itself. TestBed numbers repeated objects within each entry.
    const objects = new Map<object, number>();
    return JSON.stringify(entry, (_, value) => {
      if (value && typeof value === 'object') {
        if (objects.has(value)) {
          return `ɵobj#${objects.get(value)}`;
        }
        objects.set(value, objects.size);
      }
      if (typeof value === 'function') {
        if (!references.has(value)) {
          references.set(value, references.size);
        }
        return `function#${references.get(value)}`;
      }
      return value;
    });
  };
};

// Check the group and its tokens before comparing complete recipes. Reading
// the original factory of an unrelated, mocked provider can run user code.
const removalTokens = (entry: unknown, tokens: unknown[]): boolean => {
  if (Array.isArray(entry)) {
    tokens.push(entry.length);
    for (const child of entry) {
      if (!removalTokens(child, tokens)) {
        return false;
      }
    }
  } else if (entry && typeof entry === 'object' && 'provide' in entry) {
    const descriptor = helperExtractPropertyDescriptor(entry, 'provide');
    // Let the full comparison read a token getter once, including on a copy.
    if (!descriptor || descriptor.get) {
      return false;
    }
    tokens.push(descriptor.value);
  } else if (entry && typeof entry === 'object') {
    // Wrapped imports can have the same module and different providers.
    const module = Object.getOwnPropertyDescriptor(entry, 'ngModule');
    const providers = Object.getOwnPropertyDescriptor(entry, module ? 'providers' : 'ɵproviders');
    if (module?.get || providers?.get) {
      return false;
    }
    tokens.push(module?.value);
    if (providers) {
      return removalTokens(providers.value, tokens);
    }
  } else {
    tokens.push(entry);
  }
  return true;
};

const matchRemoval = (entries?: readonly unknown[]) => {
  if (!entries?.length) {
    return undefined;
  }
  const key = createEntryKey();
  const token = (entry: unknown) => {
    const group: unknown[] = [];
    return removalTokens(entry, group) ? key(group) : undefined;
  };
  const tokens = new Set<string | undefined>();
  const values = new Set<string>();
  for (const entry of entries) {
    tokens.add(token(entry));
    values.add(key(entry));
  }
  return (entry: unknown) => {
    const group = token(entry);
    return (group === undefined || tokens.has(undefined) || tokens.has(group)) && values.has(key(entry));
  };
};

// View Engine and repeated configurations need the caller's queue.
const queuedEntries = (metadata: ModuleMetadata, queue: Queue, field: ModuleList) => {
  let entries: unknown[] = metadata[field] ?? [];
  for (const [, { set, remove, add }] of queue) {
    if (set && field in set) {
      entries = set[field] ?? [];
    }
    const removed = matchRemoval(remove?.[field]);
    if (removed) {
      const retained = [];
      for (const entry of entries) {
        if (!removed(entry)) {
          retained.push(entry);
        }
      }
      entries = retained;
    }
    const additions = add?.[field];
    if (additions) {
      entries = [...entries, ...additions];
    }
  }
  return entries;
};

// Angular appends entries. Match additions from the end in case the same object was removed and added again.
const countOriginalEntries = (active: unknown[], queue: Queue, field: ModuleList) => {
  let end = active.length;
  for (let index = queue.length - 1; index >= 0; index -= 1) {
    const added = queue[index][1].add?.[field] ?? [];
    for (let position = added.length - 1; position >= 0; position -= 1) {
      if (active[end - 1] === added[position]) {
        end -= 1;
      }
    }
  }
  return end;
};

// View Engine queues module overrides until compilation. A removed re-export
// must not bring a removed import back into the real dependency graph.
const queuedModule = (metadata: ModuleMetadata, queue: Queue) => {
  const lists: Record<string, unknown[]> = {};
  for (const field of moduleLists) {
    lists[field] = queuedEntries(metadata, queue, field);
  }
  return { ...metadata, ...lists };
};

// Remove original entries before changing a wrapper or a provider group. TestBed additions keep their own recipes.
export const resolveModuleOverrides = (metadata: ModuleMetadata, queue: Queue, resolved?: ModuleMetadata) => {
  let original = metadata;
  let added: ModuleMetadata = {};
  const active = resolved ?? queuedModule(metadata, queue);
  for (const field of ['imports', 'providers'] as const) {
    if (moduleListChange(queue, field) === 'merge') {
      const entries = active[field] ?? [];
      const end = countOriginalEntries(entries, queue, field);
      original = { ...original, [field]: entries.slice(0, end) };
      added = { ...added, [field]: entries.slice(end) };
    }
  }
  return { original, added, active, replaceProviders: moduleListChange(queue, 'providers') === 'set' };
};

// TestBed owns the recipes it adds. Preserve them even when the declaration scope changes.
export const restoreModuleProviders = (metadata: NgModule, added: NgModule['providers'], override?: NgModule) => {
  if (added) {
    const restored = [...(metadata.providers ?? []), ...added];
    const entries = metadata.providers && moduleEntries.get(metadata.providers);
    if (entries) {
      const current = [...entries];
      for (const provider of added) {
        current.push([provider, provider]);
      }
      moduleEntries.set(restored, current);
    }
    coreDefineProperty(metadata, 'providers', restored, true);
    if (override) {
      coreDefineProperty(override, 'providers', restored, true);
    }
  }
};

// Skip changes already merged into the kept module's metadata.
export const getModuleReplays = (type: Type<unknown>, fields: NgModule, queue: Queue) => {
  const replays: MetadataOverride<Record<string, unknown>>[] = [];
  const kept = !readMockOf(type);
  for (const [, override] of queue) {
    const replay: MetadataOverride<Record<string, unknown>> = {};
    for (const operation of ['set', 'remove', 'add'] as const) {
      if (!override[operation]) {
        continue;
      }
      const change: Record<string, unknown> = { ...override[operation] };
      for (const key of Object.keys(change)) {
        if (!(key in fields) || (kept && isModuleList(key))) {
          delete change[key];
        }
      }
      replay[operation] = change;
    }
    replays.push(replay);
  }
  // Only kept modules map original entries to rewritten ones. TestBed owns the replayed lists on a mock.
  return { lists: kept ? getModuleLists(fields) : undefined, replays };
};

// A retained subclass imports the selected mock. Keep that identity when
// TestBed adds or replaces declarations, including inside a provider wrapper.
const selectedEntries = (entries: unknown[], mocks: ReadonlyMap<unknown, Type<unknown>>): unknown[] => {
  const result: unknown[] = [];
  for (const item of entries) {
    if (Array.isArray(item)) {
      result.push(selectedEntries(item, mocks));
      continue;
    }
    const entry = resolveModuleEntry(item);
    const selected = mocks.get(entry.token);
    if (selected && readMockOf(selected) === entry.token) {
      result.push(entry.wrapper ? { ngModule: selected, providers: entry.wrapper.providers } : selected);
    } else {
      result.push(item);
    }
  }
  return result;
};

export const selectedOverride = (override: MetadataOverride<NgModule>, mocks: ReadonlyMap<unknown, Type<unknown>>) => {
  const result: MetadataOverride<NgModule> = {};
  for (const operation of ['set', 'add', 'remove'] as const) {
    const fields = override[operation];
    if (!fields) {
      continue;
    }
    const change: Record<string, unknown> = { ...fields };
    for (const key of ['imports', 'exports', 'declarations'] as const) {
      const entries = fields[key];
      if (entries) {
        change[key] = selectedEntries(entries, mocks);
      }
    }
    result[operation] = change;
  }
  return result;
};
