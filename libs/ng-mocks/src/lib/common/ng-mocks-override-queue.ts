import { Component, Directive, NgModule, Pipe } from '@angular/core';
import { MetadataOverride } from '@angular/core/testing';

import { AnyType, DirectiveIo, Type } from './core.types';
import { matchRemoval } from './ng-mocks-module-removal';
import { getGlobalState } from './ng-mocks-universe';

export type OverrideKey = 'overrideComponent' | 'overrideDirective' | 'overridePipe' | 'overrideModule';
// Older component metadata can specify custom interpolation delimiters.
type ComponentMetadata = Component & { interpolation?: [string, string] };
export type Override = MetadataOverride<ComponentMetadata & Pipe & NgModule>;
export type OverrideRecord = [OverrideKey, Override] & { generated?: boolean };

// The same TestBed receives overrides from both package entry points.
export const overrides = getGlobalState('template:queue', () => new Map<Type<unknown>, OverrideRecord[]>());

export const changes = ([, { set, add, remove }]: OverrideRecord, key: keyof NonNullable<Override['set']>): boolean =>
  [set, add, remove].some(change => !!change && key in change);

const changesAliases = (entry: OverrideRecord): boolean =>
  changes(entry, 'inputs') || changes(entry, 'outputs') || changes(entry, 'exportAs');

export const changesBindings = (entry: OverrideRecord): boolean =>
  entry[0] === 'overridePipe'
    ? changes(entry, 'pure') || changes(entry, 'name')
    : changesAliases(entry) || changes(entry, 'hostDirectives') || changes(entry, 'selector');

export const hasBindingOverrides = (type: Type<unknown>): boolean => !!overrides.get(type)?.some(changesBindings);

// A compiled definition can still contain an alias from an earlier override.
export const getBindingOverrides = (type: Type<unknown>, key: 'inputs' | 'outputs'): DirectiveIo[] => {
  const bindings: DirectiveIo[] = [];
  for (const [, { set, add }] of overrides.get(type) ?? []) {
    bindings.push(...(set?.[key] ?? []), ...(add?.[key] ?? []));
  }

  return bindings;
};

export const hasInheritedBindingOverrides = (type: Type<unknown>): boolean => {
  if (overrides.size === 0) {
    return false;
  }
  for (
    let base = Object.getPrototypeOf(type);
    base && base !== Function.prototype;
    base = Object.getPrototypeOf(base)
  ) {
    if (hasBindingOverrides(base)) {
      return true;
    }
  }
  return false;
};

export const changesDependencies = (entry: OverrideRecord) =>
  changes(entry, 'imports') ||
  changes(entry, 'providers') ||
  changes(entry, 'viewProviders') ||
  changes(entry, 'hostDirectives') ||
  changes(entry, 'template') ||
  changes(entry, 'interpolation');

export const getOverriddenModules = (includeDeclarations = false) => {
  const modules = new Set<Type<unknown>>();
  for (const [type, queue] of overrides) {
    if (queue[0][0] === 'overrideModule' || (includeDeclarations && queue.some(changesDependencies))) {
      modules.add(type);
    }
  }
  return modules;
};

// View Engine and repeated configurations need the caller's queue.
export const queuedEntries = <K extends string, T>(
  metadata: Partial<Record<K, T[]>>,
  queue: Array<[string, MetadataOverride<Partial<Record<K, T[]>>>]>,
  field: K,
  comparison: 'values' | 'references' = 'references',
) => {
  let entries: T[] = metadata[field] ?? [];
  for (const [, { set, remove, add }] of queue) {
    if (set && field in set) {
      entries = set[field] ?? [];
    }
    const removed = matchRemoval(remove?.[field], comparison);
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

const declarationOverrides: ReadonlyMap<AnyType<unknown>, OverrideRecord[]> = overrides;

export const getDeclarationChanges = (type: AnyType<unknown>) => {
  const queue = declarationOverrides.get(type);
  if (!queue) {
    return undefined;
  }
  const changes = [];
  for (const entry of queue) {
    if (!entry.generated) {
      changes.push(entry);
    }
  }
  return { component: queue[0][0] === 'overrideComponent', generated: changes.length !== queue.length, changes };
};

// A new mock starts from the caller's hosts. The active renderer must
// continue to see the generated hosts installed in its own TestBed.
export const getCallerHosts = (type: AnyType<unknown>, original: Directive, active: Directive) => {
  const history = getDeclarationChanges(type);
  return history?.generated ? queuedEntries(original, history.changes, 'hostDirectives') : active.hostDirectives;
};

// TestBed replaces non-array metadata on set and add. It compares the complete value on remove.
export const resolveQueuedValue = <
  K extends 'selector' | 'exportAs' | 'name' | 'pure' | 'host' | 'template' | 'interpolation',
>(
  type: Type<unknown>,
  key: K,
  original: Partial<ComponentMetadata & Pipe>[K],
) => {
  let value = original;
  for (const [, { set, add, remove }] of overrides.get(type) ?? []) {
    const change = set ?? add;
    if (change && key in change) {
      value = change[key];
    } else if (remove && key in remove && JSON.stringify(remove[key]) === JSON.stringify(value)) {
      value = undefined;
    }
  }
  return value;
};

export const resolveQueuedBindings = (
  type: Type<unknown>,
  key: 'inputs' | 'outputs',
  original: DirectiveIo[],
): DirectiveIo[] => {
  let result = original;
  const queue = overrides.get(type)!;
  for (let index = 0; index < queue.length; index += 1) {
    const override = queue[index][1];
    const remove: DirectiveIo[] | undefined = override.remove?.[key];
    const add = override.add?.[key];
    if (override.set && key in override.set) {
      result = override.set[key] ?? [];
    }
    if (remove) {
      result = result.filter(binding => remove.indexOf(binding) === -1);
    }
    if (add) {
      result = [...result, ...add];
    }
  }

  return result;
};
