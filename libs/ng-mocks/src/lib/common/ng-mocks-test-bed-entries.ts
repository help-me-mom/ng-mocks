import { TestModuleMetadata } from '@angular/core/testing';

import { Choices as Resolutions, getGutsChoices } from '../mock/check-guts-cache';
import { hasGutsChanges } from '../mock/has-guts-changes';

import { flatten } from './core.helpers';
import { AnyDeclaration } from './core.types';
import { resolveForwardRef } from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import { isNgDef } from './func.is-ng-def';
import { isStandalone } from './func.is-standalone';
import { resolveModuleEntry } from './func.resolve-module-entry';
import ngMocksUniverse from './ng-mocks-universe';

export type Selections = Map<AnyDeclaration<any>, { isMock: boolean; start: number }>;

export const collectEntries = (moduleDef: TestModuleMetadata) => {
  const entries = [];
  const references = ngMocksUniverse.config.get('mockNgDefResolver').forwardRefs;
  for (const key of ['imports', 'declarations'] as const) {
    let previous: unknown;
    for (const input of flatten(moduleDef[key])) {
      const entry = resolveForwardRef(input, references);
      if (!entry || entry === previous) {
        continue;
      }
      const resolved = typeof entry === 'object' ? resolveModuleEntry(entry) : undefined;
      const def = resolved ? resolved.token : entry;
      const mockOf = readMockOf(def);
      const isImport = key === 'imports';
      const local = getGutsChoices(entry);
      // MockBuilder already keeps one bare import. Each wrapper or temporary
      // provider module still contributes its own providers in order.
      previous = isImport && typeof entry === 'function' && !local ? entry : undefined;
      entries.push({ def, entry, isImport, isMock: !!mockOf, local, resolved, source: mockOf || def });
    }
  }

  return entries;
};

export type Entry = ReturnType<typeof collectEntries>[number];

export const getActiveEntries = (entries: Entry[]) => {
  const imports = new Map<object, unknown>();
  for (const { entry, def } of entries) {
    imports.set(entry, def);
  }
  return imports;
};

// A caller can keep a wrapper object but point it at another module.
export const hasRemovedImport = (original: Map<object, unknown>, imports: Map<object, unknown>) => {
  for (const [entry, def] of original) {
    if (imports.get(entry) !== def) {
      return true;
    }
  }
  return false;
};

// A kept module supplies the original recipe until we apply exclusions and bare token mocks.
const needsReplay = (request: Resolutions, imports: Map<object, unknown>) => {
  const { expose, kept, original, resolutions } = request.siblings!;
  // With the original imports in place, wrapper choices still apply to shared module providers.
  return expose.size > 0 || hasRemovedImport(original, imports) || hasGutsChanges(kept, resolutions);
};

// Removing the last mock can leave its provider module or a kept sibling in an otherwise real TestBed.
export const needsRebuild = (entries: Entry[], retained?: Resolutions) => {
  let imports: Map<object, unknown> | undefined;
  const requests = new Set<Resolutions>();
  if (retained) {
    requests.add(retained);
  }
  for (const { isMock, local } of entries) {
    if (isMock !== entries[0].isMock) {
      return true;
    }
    if (local?.owner) {
      imports ??= getActiveEntries(entries);
      if (!imports.has(local.owner)) {
        return true;
      }
    }
    // Copied imports retain the request on the generated entries.
    if (local) {
      requests.add(local.request ?? local);
    }
  }
  for (const request of requests) {
    if (!request.siblings) {
      continue;
    }
    imports ??= getActiveEntries(entries);
    if (needsReplay(request, imports)) {
      return true;
    }
  }
  return false;
};

// A copied imports array can combine wrappers from separate ngMocks.guts calls.
// Apply each request once, even if it supplied several wrappers.
export const collectRequests = (retained: Resolutions | undefined, entries: Entry[], selected: Selections) => {
  const active: Entry[] = [];
  const requests = new Map<Resolutions, Set<Resolutions>>();
  const pending = new Set<Resolutions>();
  for (let index = 0; index < entries.length; index += 1) {
    const { local, source } = entries[index];
    const superseded = index < selected.get(source)!.start;
    if (!superseded) {
      active.push(entries[index]);
    }
    if (!local) {
      continue;
    }
    const request = local.request ?? local;
    // A discarded wrapper or its temporary provider module can still identify a kept sibling.
    if (superseded || local.owner) {
      if (request.siblings && !requests.has(request)) {
        requests.set(request, new Set());
        pending.add(request);
      }
      continue;
    }
    // The first active wrapper determines this request's position.
    if (pending.delete(request)) {
      requests.delete(request);
    }
    const group = requests.get(request) ?? new Set();
    if (local !== request) {
      group.add(local);
    }
    requests.set(request, group);
  }
  // Choices carried only by the arrays precede the active wrappers.
  if (retained?.siblings && !requests.has(retained)) {
    return { active, requests: new Map<Resolutions, Set<Resolutions>>([[retained, new Set()], ...requests]) };
  }
  return { active, requests };
};

export const invalidPlacement = ({ def, isImport }: Entry): boolean =>
  isImport ? !isStandalone(def) && (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')) : isStandalone(def);

export const selectEntries = (entries: Entry[]): Selections => {
  const selected: Selections = new Map();
  // A change of mode supersedes earlier entries for the same source. Keep all
  // wrappers since the last change so each contributes providers in order.
  for (let index = 0; index < entries.length; index += 1) {
    const { source, isMock } = entries[index];
    if (selected.get(source)?.isMock !== isMock) {
      selected.set(source, { isMock, start: index });
    }
  }

  return selected;
};
