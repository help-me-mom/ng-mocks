import { NgModule } from '@angular/core';
import { MetadataOverride, TestBedStatic } from '@angular/core/testing';

import { getKeptModules, invalidateModuleSelections } from '../mock/check-guts-cache';
import { getConstructorPrototype } from '../mock-service/check.is-object-prototype';

import coreDefineProperty from './core.define-property';
import coreReflectModuleResolve from './core.reflect.module-resolve';
import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import { getModuleProviders, resolveModuleEntry, withMockResolver } from './func.resolve-module-entry';
import { rememberModuleInjector } from './ng-mocks-declaration-factories';
import {
  getModuleEntries,
  hasComparisons,
  ModuleEntries,
  ModuleListState,
  originalEntries,
  remainingEntries,
  rememberGroupRemovals,
  remapEntries,
  Replay,
  selectedList,
} from './ng-mocks-module-lists';
import { generatedEntries, sameRegistrations } from './ng-mocks-module-registrations';
import { queuedEntries } from './ng-mocks-override-queue';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

// Older Angular versions also register entry components on the module.
type ModuleMetadata = NgModule & { entryComponents?: unknown[] };
const scopeLists = ['imports', 'exports', 'declarations'] as const;
const moduleLists = ['providers', ...scopeLists, 'bootstrap', 'entryComponents', 'schemas'] as const;
type ModuleList = (typeof moduleLists)[number];
type Queue = Array<[string, MetadataOverride<ModuleMetadata>]>;

// TestBed can update a kept child in place without changing the parent.
export const sameModuleLists = (type: Type<unknown>, current: ModuleMetadata, pending: Queue = []) => {
  const previous: ModuleMetadata = coreReflectModuleResolve(type);
  // Compare the registrations TestBed will install when both builds are imported together.
  const active = new Map(generatedLists.get(type) ?? getModuleLists(previous));
  if (pending.length > 0) {
    const mocks = getKeptModules(new Set([type]), readMockOf(type))!;
    for (const [, override] of pending) {
      updateModuleLists(active, override, selectedOverride(override, mocks));
    }
  }
  for (const key of moduleLists) {
    const entries = getModuleEntries(active.get(key)!);
    const selected = selectedList(entries);
    if (sameRegistrations(selected, current[key])) {
      continue;
    }
    // The fresh build can reflect a TestBed that removes repeated groups by value.
    // Compare the surviving entries in order without resolving the providers again.
    if (!hasComparisons(entries)) {
      return false;
    }
    const retained = [];
    for (let index = 0; index < entries.length; index += 1) {
      if (!entries[index][3]) {
        retained.push(selected[index]);
      }
    }
    if (!sameRegistrations(retained, current[key])) {
      return false;
    }
  }
  return true;
};

export const invalidateBuild = (source: Type<unknown>, declaration = true) => {
  const cached = ngMocksUniverse.global.get('builder:config');
  if (cached && (cached.nativeModules.has(source) || (declaration && cached.buildConfig.has(source)))) {
    // The compiled TestBed includes the callback's overrides. A fresh build() still needs to discover them.
    if (cached.applyingCallbacks) {
      cached.staleMetadata = true;
    } else {
      ngMocksUniverse.global.delete('builder:config');
    }
  }
};

export const invalidateModule = (source: Type<unknown>) => {
  invalidateModuleSelections(source);
  invalidateBuild(source, false);
};

// Two different wrappers can become equal after a provider is excluded.
// Match later removals against the original list and install the surviving resolved entries.
export type { ModuleEntries } from './ng-mocks-module-lists';
export const moduleEntries = getGlobalState('module:entries', () => new WeakMap<object, ModuleEntries>());

export const getModuleLists = (active: ModuleMetadata, original = active, queue: Queue = []) => {
  const lists = new Map<ModuleList, ModuleListState>();
  for (const key of moduleLists) {
    const list = active[key];
    const entries = list && moduleEntries.get(list);
    if (entries) {
      lists.set(key, entries);
    }
  }
  // Generated classes can receive additions to any list, even if it was empty.
  // For an original class, only its scope needs help with later mock selections.
  const initial = queue.slice();
  for (const key of original === active ? moduleLists : scopeLists) {
    if (!lists.has(key)) {
      // Capture the operations, leaving their arrays live until a correction is needed.
      const read = () => {
        const values = active[key] ?? queuedEntries(original, initial, key);
        const entries = originalEntries(values);
        // A later configuration can select the first mock after TestBed removed a real module.
        if ((key === 'imports' || key === 'exports') && !active[key] && initial.length > 0) {
          countOriginalEntries(values, initial, key, entries);
        }
        return entries;
      };
      lists.set(key, { read });
    }
  }
  return lists;
};

const needsRefresh = (list: ModuleListState) => !Array.isArray(list) && list.corrected;

export const updateModuleLists = (
  lists: ReturnType<typeof getModuleLists>,
  override: MetadataOverride<ModuleMetadata>,
  active?: MetadataOverride<ModuleMetadata>,
) => {
  const corrected: Record<string, unknown[]> = {};
  const replays: Replay[] = [];
  const selected = active ?? override;
  for (const field of moduleLists) {
    const operation = override.set && field in override.set ? 'set' : 'add';
    const list = operation === 'set' ? [] : lists.get(field);
    if (!list) {
      continue;
    }
    // TestBed replays all earlier overrides, including changes to other fields.
    const removing = !!override.remove?.[field]?.length;
    const refresh = removing || needsRefresh(list);
    if (operation === 'add' && !override.add?.[field] && !removing) {
      if (refresh) {
        corrected[field] = selectedList(list, replays, field);
      }
      continue;
    }
    const added = override[operation]?.[field] ?? [];
    const additions = remapEntries(
      { read: () => originalEntries(added) },
      added,
      selected[operation]?.[field] ?? added,
    );
    // TestBed replays earlier removals on the latest arrays as well.
    const remaining = () => {
      const removals = override.remove?.[field];
      const next = remainingEntries(getModuleEntries(list), removals, !!active);
      // Only a change to the original module compares its original groups.
      if ((field === 'providers' || field === 'imports' || field === 'exports') && removals) {
        rememberGroupRemovals(next, removals, next.length, !!active);
      }
      next.push(...getModuleEntries(additions));
      return next;
    };
    // TestBed already received the remapped additions. Refresh them on the next change.
    const updated = { read: remaining, corrected: refresh || needsRefresh(additions) };
    lists.set(field, updated);
    if (refresh) {
      corrected[field] = selectedList(updated, replays, field);
    }
  }
  return Object.keys(corrected).length > 0 ? [{ set: corrected }, ...replays] : replays;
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

// Angular appends entries. Match additions from the end in case the same object was removed and added again.
const countOriginalEntries = (active: unknown[], queue: Queue, field: ModuleList, entries?: ModuleEntries) => {
  let end = active.length;
  for (let index = queue.length - 1; index >= 0; index -= 1) {
    const { add, remove, set } = queue[index][1];
    if (set && field in set) {
      break;
    }
    const added = add?.[field] ?? [];
    for (let position = added.length - 1; position >= 0; position -= 1) {
      if ((entries?.[end - 1]?.[0] ?? active[end - 1]) === added[position]) {
        end -= 1;
      }
    }
    const removals = remove?.[field];
    if (entries && removals) {
      rememberGroupRemovals(entries, removals, end);
    }
  }
  return end;
};

// View Engine queues module overrides until compilation. A removed re-export
// must not bring a removed import back into the real dependency graph.
export const queuedModule = (metadata: ModuleMetadata, queue: Queue, comparison: 'values' | 'references') => {
  const lists: Record<string, unknown[]> = {};
  for (const field of moduleLists) {
    lists[field] = queuedEntries(metadata, queue, field, comparison);
  }
  return { ...metadata, ...lists };
};

// Remove original entries before changing a wrapper or a provider group. TestBed additions keep their own recipes.
export const resolveModuleOverrides = (metadata: ModuleMetadata, queue: Queue, resolved?: ModuleMetadata) => {
  let original = metadata;
  let added: ModuleMetadata = {};
  // An unresolved View Engine queue compares repeated entries by value.
  const active = resolved ?? queuedModule(metadata, queue, 'values');
  for (const field of ['imports', 'providers'] as const) {
    if (moduleListChange(queue, field) === 'merge') {
      const entries = active[field] ?? [];
      const end = countOriginalEntries(entries, queue, field);
      original = { ...original, [field]: entries.slice(0, end) };
      added = { ...added, [field]: entries.slice(end) };
    }
  }
  return {
    original,
    added,
    active,
    addedImports: moduleListChange(queue, 'imports') === 'set' ? active.imports : added.imports,
    replaceProviders: moduleListChange(queue, 'providers') === 'set',
  };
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
export const getModuleReplays = (
  type: Type<unknown>,
  fields: NgModule,
  queue: Queue,
  applied: number,
  mocks?: ReadonlyMap<unknown, Type<unknown>>,
) => {
  const replays: Replay[] = [];
  const kept = !readMockOf(type);
  // Only kept modules map original entries to rewritten ones. TestBed owns the replayed lists on a mock.
  const lists = kept ? getModuleLists(fields, coreReflectModuleResolve(type), queue) : undefined;
  for (const field of ['providers', 'imports', 'exports'] as const) {
    const initial = lists?.get(field);
    const active = fields[field];
    if (!lists || !Array.isArray(initial) || !active) {
      continue;
    }
    // View Engine queues removals until compilation. Preserve later additions when replaying them.
    const entries: ModuleEntries = [...initial];
    countOriginalEntries(active, queue.slice(0, applied), field, entries);
    if (hasComparisons(entries)) {
      lists.set(field, entries);
      replays.unshift({ set: { [field]: selectedList(entries, replays, field) } });
    }
  }
  for (let index = 0; index < queue.length; index += 1) {
    const override = queue[index][1];
    const replay: MetadataOverride<Record<string, unknown>> = {};
    for (const operation of ['set', 'remove', 'add'] as const) {
      if (!override[operation]) {
        continue;
      }
      const change: Record<string, unknown> = { ...override[operation] };
      for (const key of Object.keys(change)) {
        if (!(key in fields) || (kept && index < applied && isModuleList(key))) {
          delete change[key];
        }
      }
      replay[operation] = change;
    }
    // TestBed can add, set or remove entries between build() and configuration.
    if (lists && index >= applied) {
      const selected = mocks ? selectedOverride(replay, mocks) : replay;
      replays.push(selected, ...updateModuleLists(lists, replay, selected));
    } else {
      replays.push(replay);
    }
  }
  return { lists, replays };
};

// Compare the installed wrapper when deciding whether to reuse a module.
// On the next override, resolve the caller's current module and provider list.
const originalWrappers = getGlobalState('module:overrideWrappers', () => new WeakMap<object, unknown>());

// A retained subclass imports the selected mock. Keep that identity when
// TestBed adds or replaces declarations, including inside a provider wrapper.
const selectedEntries = (entries: unknown[], mocks: ReadonlyMap<unknown, Type<unknown>>): unknown[] =>
  withMockResolver(() => {
    const result: unknown[] = [];
    let changed = false;
    for (const item of entries) {
      if (Array.isArray(item)) {
        const group = selectedEntries(item, mocks);
        if (group !== item) {
          // A temporary group can carry the original recipes for TestBed's comparison.
          const comparison = Object.getOwnPropertyDescriptor(item, 'toJSON');
          if (comparison) {
            Object.defineProperty(group, 'toJSON', comparison);
          }
          generatedEntries.set(group, { group: item, original: item, entries: group });
        }
        changed ||= group !== item;
        result.push(group);
        continue;
      }
      const original = originalWrappers.get(item as object) ?? item;
      const entry = resolveModuleEntry(original);
      const selected = mocks.get(entry.token);
      if (selected && readMockOf(selected) === entry.token) {
        changed = true;
        if (entry.wrapper) {
          // An override can target a module that TestBed never imports.
          // Let Angular request its providers and write back the resolved list.
          const wrapper = {
            ngModule: selected,
            get providers() {
              return getModuleProviders(entry);
            },
            set providers(value) {
              coreDefineProperty(this, 'providers', value, true);
            },
          };
          originalWrappers.set(wrapper, original);
          // A downlevel object spread would evaluate the getter during Object.assign.
          generatedEntries.set(wrapper, {
            value: entry.value,
            token: entry.token,
            wrapper: entry.wrapper,
            module: selected,
            get providers() {
              return getModuleProviders(entry);
            },
          });
          result.push(wrapper);
        } else {
          result.push(selected);
        }
      } else {
        changed ||= original !== item;
        result.push(original);
      }
    }
    return changed ? result : entries;
  });

export const selectedOverride = (override: MetadataOverride<NgModule>, mocks: ReadonlyMap<unknown, Type<unknown>>) => {
  // Removals compare the original entries. Resolving their references can run unused factories.
  const result = { ...override };
  for (const operation of ['set', 'add'] as const) {
    const fields = override[operation];
    if (!fields) {
      continue;
    }
    const change: Record<string, unknown> = { ...fields };
    for (const key of scopeLists) {
      const entries = fields[key];
      if (entries) {
        change[key] = selectedEntries(entries, mocks);
      }
    }
    result[operation] = change;
  }
  return result;
};

export const generatedLists = getGlobalState(
  'module:generatedLists',
  () => new Map<Type<unknown>, ReturnType<typeof getModuleLists>>(),
);

const getGeneratedLists = (type: Type<unknown>, queue?: Queue) => {
  let lists = generatedLists.get(type);
  if (!lists) {
    const metadata = coreReflectModuleResolve(type);
    lists = queue ? getModuleLists({}, metadata, queue) : getModuleLists(metadata);
    generatedLists.set(type, lists);
  }
  return lists;
};

// An unchanged parent has no generated override. A late import can still refer to a mock.
export const getKeptLists = (source: Type<unknown>, queue: Queue) =>
  readMockOf(source) ? undefined : getGeneratedLists(source, queue);

const keptSubclass = (type: Type<unknown>, source: Type<unknown>) =>
  readMockOf(type) === source && Object.getPrototypeOf(type.prototype) === source.prototype;

// TestBed already queued the original additions. Correct only the references that now have mocks.
export const remapQueuedScope = (
  source: Type<unknown>,
  type: Type<unknown>,
  queue: Queue,
  mocks: Map<Type<unknown>, Type<unknown>>,
) => {
  const selected: Record<string, unknown[]> = {};
  const replays: Replay[] = [];
  if (type !== source && !keptSubclass(type, source)) {
    return replays;
  }
  const lists = getGeneratedLists(type, type === source ? queue : undefined);
  for (const key of scopeLists) {
    if (moduleListChange(queue, key)) {
      const list = lists.get(key)!;
      const current = getModuleEntries(list);
      const entries = selectedList(current);
      const mapped = selectedEntries(entries, mocks);
      if (mapped !== entries || needsRefresh(list)) {
        lists.set(key, remapEntries(list, entries, mapped));
        selected[key] = selectedList(current, replays, key, mapped);
      }
    }
  }
  if (Object.keys(selected).length > 0) {
    replays.unshift({ set: selected });
  }
  return replays;
};

// A mixed scope can keep a parent through a generated subclass. Its lists belong
// to this TestBed even when another build reuses the same generated class.
export const forwardModuleOverride = (
  source: Type<unknown>,
  override: MetadataOverride<NgModule>,
  mocks: Map<Type<unknown>, Type<unknown>> | undefined,
  apply: TestBedStatic['overrideModule'],
) => {
  // Compare the immediate prototypes without calling application code through instanceof.
  if (Object.getPrototypeOf(source.prototype) === getConstructorPrototype(readMockOf(source))) {
    // Direct removals target the resolved entries, even after an original group comparison.
    for (const replay of updateModuleLists(getGeneratedLists(source), override)) {
      apply(source, replay);
    }
    return;
  }
  const selected = mocks?.get(source);
  if (!selected || !keptSubclass(selected, source)) {
    return;
  }
  rememberModuleInjector(selected);
  const active = selectedOverride(override, mocks!);
  apply(selected, active);
  for (const replay of updateModuleLists(getGeneratedLists(selected), override, active)) {
    apply(selected, selectedOverride(replay, mocks!));
  }
};
