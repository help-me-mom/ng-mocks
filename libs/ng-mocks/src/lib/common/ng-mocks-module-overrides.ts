import { NgModule } from '@angular/core';
import { MetadataOverride } from '@angular/core/testing';

type ModuleList = 'providers' | 'imports';
type Queue = Array<[string, MetadataOverride<NgModule>]>;

// A set replaces the entire list. Let TestBed replay that override in full.
export const hasModuleRemoval = (queue: Queue, field: ModuleList) => {
  let removed = false;
  for (const [, { set, remove }] of queue) {
    if (set && field in set) {
      return false;
    }
    removed ||= !!remove?.[field];
  }
  return removed;
};

// View Engine and repeated configurations need the caller's queue. Compare whole entries as TestBed does.
const queuedEntries = (metadata: NgModule, queue: Queue, field: ModuleList) => {
  const references = new Map<unknown, number>();
  const key = (entry: unknown) => {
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
  let entries = [...(metadata[field] ?? [])];
  for (const [, { remove, add }] of queue) {
    const list = remove?.[field];
    if (list) {
      const removed = new Set<string>();
      for (const entry of list) {
        removed.add(key(entry));
      }
      const retained = [];
      for (const entry of entries) {
        if (!removed.has(key(entry))) {
          retained.push(entry);
        }
      }
      entries = retained;
    }
    entries.push(...(add?.[field] ?? []));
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

// Remove original entries before changing a wrapper or a provider group. TestBed additions keep their own recipes.
export const resolveModuleOverrides = (metadata: NgModule, queue: Queue, resolved?: NgModule) => {
  let original = metadata;
  let added: NgModule = {};
  for (const field of ['providers', 'imports'] as const) {
    if (!hasModuleRemoval(queue, field)) {
      continue;
    }
    const active = resolved?.[field] ?? queuedEntries(metadata, queue, field);
    const end = countOriginalEntries(active, queue, field);
    original = { ...original, [field]: active.slice(0, end) };
    added = { ...added, [field]: active.slice(end) };
  }
  return { original, added };
};
