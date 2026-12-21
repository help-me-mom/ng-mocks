import { MetadataOverride } from '@angular/core/testing';

import coreDefineProperty from './core.define-property';
import { isForwardReference } from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import { resolveModuleEntry } from './func.resolve-module-entry';
import { generatedEntries } from './ng-mocks-module-registrations';
import { matchRemoval } from './ng-mocks-module-removal';

// Keep the original entry for removals and the selected entry for TestBed.
type Comparison = { input: unknown; removal: unknown };
type ModuleEntry = [unknown, unknown, (() => unknown)?, Comparison?];
export type ModuleEntries = ModuleEntry[];
export type ModuleListState = ModuleEntries | { read: () => ModuleEntries; corrected?: boolean };
export type Replay = MetadataOverride<Record<string, unknown>>;

export const getModuleEntries = (list: ModuleListState) => (Array.isArray(list) ? list : list.read());

const selectedEntry = ([input, value, resolve]: ModuleEntry) => {
  // Cached declarations must be compared with the entry they actually installed.
  if (!resolve) {
    return value;
  }
  const selected = resolve();
  // Several references can initially select the same mock. Check the current target of each one.
  const source = isForwardReference(input) && readMockOf(selected);
  if (source) {
    const target = resolveModuleEntry(input).value;
    return target === source ? selected : target;
  }
  return selected;
};

// A single provider can also contain repeated objects in its value or dependencies.
const isGroup = (entry: unknown) => !!entry && typeof entry === 'object';

export const hasComparisons = (entries: ModuleEntries) => {
  for (const entry of entries) {
    if (entry[3]) {
      return true;
    }
  }
  return false;
};

export const selectedList = (list: ModuleListState, replays?: Replay[], field = 'providers', mapped?: unknown[]) => {
  const entries: unknown[] = [];
  const items = getModuleEntries(list);
  const compare = replays && hasComparisons(items);
  const removals: unknown[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const selected = mapped ? mapped[index] : selectedEntry(item);
    const comparison = item[3];
    if (compare && (comparison || (isGroup(item[0]) && selected !== item[0]))) {
      // TestBed compares groups before flattening them. Scope each removal to the
      // matching occurrence and leave unrelated, mocked factories unread.
      const group = Array.isArray(selected) ? selected.slice() : [selected];
      coreDefineProperty(group, 'toJSON', () => comparison && { index, entry: comparison.input });
      entries.push(group);
      if (comparison) {
        removals.push({ index, entry: comparison.removal });
      }
    } else {
      entries.push(selected);
    }
  }
  if (removals.length > 0) {
    replays!.push({ remove: { [field]: removals } });
  }
  return entries;
};

export const originalEntries = (items: unknown[]) => {
  const entries: ModuleEntries = [];
  for (const item of items) {
    entries.push([item, item]);
  }
  return entries;
};

// Keep the caller's arrays live. A later edit can move a mapped entry or replace it entirely.
export const remapEntries = (list: ModuleListState, original: unknown[], selected: unknown[]): ModuleListState => {
  if (original === selected) {
    return list;
  }
  const replacements = new Map<unknown, () => unknown>();
  for (let index = 0; index < original.length; index += 1) {
    const item = original[index];
    const value = selected[index];
    if (item === value) {
      continue;
    }
    if (Array.isArray(item) && Array.isArray(value)) {
      const nested = remapEntries({ read: () => originalEntries(item) }, item, value);
      replacements.set(item, () => {
        const group = selectedList(nested);
        generatedEntries.set(group, { group: item, original: item, entries: group });
        return group;
      });
    } else {
      replacements.set(item, () => value);
    }
  }
  const read = () => {
    const result: ModuleEntries = [];
    const entries = getModuleEntries(list);
    for (const entry of entries) {
      // Removing an original group must not evaluate the references inside it.
      result.push([
        entry[0],
        entry[1],
        () => {
          const item = selectedEntry(entry);
          return replacements.get(item)?.() ?? item;
        },
        entry[3],
      ]);
    }
    return result;
  };
  return { read, corrected: true };
};

export const rememberGroupRemovals = (entries: ModuleEntries, groups: unknown[], end: number, original = true) => {
  for (const group of groups) {
    if (!isGroup(group)) {
      continue;
    }
    // TestBed versions compare repeated objects differently. Only replay actual
    // value matches. A later direct removal must not retarget an earlier one.
    const matches = matchRemoval([group], 'values')!;
    for (let index = 0; index < end; index += 1) {
      const pair = entries[index];
      const input = original ? pair[0] : selectedEntry(pair);
      if (isGroup(input) && !pair[3] && matches(input)) {
        entries[index] = [pair[0], pair[1], pair[2], { input, removal: group }];
      }
    }
  }
};

export const remainingEntries = (previous: ModuleEntries, removals: unknown[] | undefined, original: boolean) => {
  const removed = matchRemoval(removals);
  const next: ModuleEntries = [];
  for (const pair of previous) {
    // Direct changes to the generated module address the resolved entries.
    if (!removed?.(original ? pair[0] : selectedEntry(pair))) {
      next.push(pair);
    }
  }
  return next;
};
