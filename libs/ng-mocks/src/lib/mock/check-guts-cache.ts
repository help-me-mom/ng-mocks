import { NgModule, Provider } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { AnyDeclaration, Type } from '../common/core.types';
import { getSourceOfMock, readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { getHostAliases, ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getDeclarationCache } from '../common/ng-mocks-declaration-cache';
import { hasChangedEntries } from '../common/ng-mocks-module-registrations';
import { getModuleResolutions } from '../common/ng-mocks-module-resolutions';
import { pendingImports } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { hasChangedValues, TrackedValues } from '../mock-service/helper.track-values';

import { hasChangedList, ProviderSource } from './clone-providers';
import { hasGutsChanges } from './has-guts-changes';

export interface Choices extends Map<AnyDeclaration<unknown>, string | undefined> {
  useFixture?: boolean;
  fromFixture?: boolean;
  late?: Map<Provider, Provider>;
  owner?: object;
  request?: Choices;
  siblings?: { expose: Set<unknown>; kept: object[]; original: Map<object, unknown>; resolutions: Choices };
  dependencies?: Map<unknown[], unknown[]>;
  wrappers?: Map<unknown, ModuleEntry>;
  providers?: Map<ProviderSource, ModuleEntry[]>;
  remappedValues?: TrackedValues;
  keptModules?: Map<Type<unknown>, Type<unknown>>;
  replacementOwner?: boolean;
  valueScope?: boolean;
  valueReferences?: Set<unknown>;
  explicitMocks?: Map<unknown, unknown>;
}

type Selection = { choices: Choices; scoped: boolean; skipMock: boolean; refresh?: boolean; explicit: boolean };

const remember = (key: string, target: object, value: Choices | Selection): void => {
  const { config } = ngMocksUniverse;
  const cache = config.get(key) ?? new WeakMap();
  cache.set(target, value);
  config.set(key, cache);
};

// Request choices belong to the generated TestBed metadata. Shared declarations
// only track the decisions that affected their own construction.
export const getGutsChoices = (target: unknown): Choices | undefined =>
  ngMocksUniverse.config.get('ngMocksGutsChoices')?.get(target);

// TestBed can add providers after the request has been copied. Inspect the active
// dependencies when configuring it, without reading any forwarded keys.
export const hasDeferredGutsProvider = (target: unknown, seen: Set<object>) => {
  const local = getGutsChoices(target);
  const request = local?.request ?? local;
  if (!request?.siblings || seen.has(request)) {
    return false;
  }
  seen.add(request);
  const { kept, resolutions } = request.siblings;
  return hasGutsChanges(kept, resolutions, undefined, new Set(), true);
};

// A copied array loses its identity. Carry the request on an empty module
// when a kept import needs it. A later TestBed override can add a dependency
// before the caller copies the array, even if it has already been destructured.
const rememberKeptImports = (imports: object[], choices: Choices) => {
  const { kept, expose, resolutions } = choices.siblings!;
  const visited = new Set<AnyDeclaration<unknown>>();
  const carry = () => {
    class ChoicesModule {}
    NgModule({})(ChoicesModule);
    remember('ngMocksGutsChoices', ChoicesModule, choices);
    imports.push(ChoicesModule);
  };
  if (expose.size > 0 || hasGutsChanges(kept, resolutions, undefined, visited)) {
    carry();
    return;
  }
  // Keep the request available for reuse without retaining listeners across
  // TestBed resets. A frozen array can still be passed directly by identity.
  const refresh = (type?: Type<unknown>) => {
    if (type && !visited.has(type)) {
      return;
    }
    visited.clear();
    if (!type || hasGutsChanges(kept, resolutions, undefined, visited)) {
      pendingImports.delete(refresh);
      if (Object.isExtensible(imports)) {
        carry();
      }
    }
  };
  pendingImports.add(refresh);
};

// Keep choices for real siblings on the array. Superseding a tagged import drops its own choices.
export const rememberGutsImports = (
  metadata: { imports: object[]; declarations: object[]; providers: object[] },
  resolutions: Choices,
  owned: ReadonlyMap<object, object | undefined>,
  expose: Set<unknown>,
  late?: Map<Provider, Provider>,
): void => {
  const remaining: Choices = new Map(resolutions);
  remaining.late = late;
  const kept: object[] = [];
  const original = new Map<object, unknown>();
  for (const entry of [...metadata.imports, ...metadata.declarations]) {
    const { token } = resolveModuleEntry(entry);
    original.set(entry, token);
    const choices = getGutsChoices(entry);
    if (choices) {
      for (const def of choices.keys()) {
        remaining.delete(def);
      }
    }
    // A wrapper can carry its own token choices and still keep the module.
    if (ngMocksUniverse.getResolution(token) === 'keep') {
      kept.push(entry);
    }
  }
  // A kept module can share a provider with a wrapper. Resolve its own choices only if it survives.
  if (kept.length > 0) {
    remaining.siblings = { expose, kept, original, resolutions };
  }
  if (remaining.size > 0 || remaining.siblings) {
    // Keep sibling choices on the request's arrays. Bare declarations can be shared across requests.
    remember('ngMocksGutsChoices', metadata.imports, remaining);
    remember('ngMocksGutsChoices', metadata.declarations, remaining);
    remember('ngMocksGutsChoices', metadata.providers, remaining);
  }
  // Keep the request identity and sibling choices when callers copy or interleave imports.
  for (const [entry, owner] of owned) {
    if (owner) {
      const providers: Choices = new Map();
      providers.owner = owner;
      providers.request = remaining;
      remember('ngMocksGutsChoices', entry, providers);
      continue;
    }
    const choices = getGutsChoices(entry);
    if (choices) {
      choices.request = remaining;
    } else {
      // Even an empty map identifies the temporary module's already resolved providers.
      remember('ngMocksGutsChoices', entry, remaining);
    }
  }
  if (remaining.siblings && owned.size === 0) {
    rememberKeptImports(metadata.imports, remaining);
  }
};

const getSelection = (target: unknown): Selection | undefined =>
  ngMocksUniverse.config.get('ngMocksGutsCache')?.get(target);

export const usesFixture = (target: unknown) => getSelection(target)?.choices.fromFixture;

export const wasKept = (source: unknown) => getSelection(getDeclarationCache(source).get(source))?.skipMock;

// A caller can register a sibling MockComponent directly alongside MockModule.
const readExplicitMock = (source: unknown) => {
  const cached = getDeclarationCache(source).get(source);
  return getSelection(cached)?.explicit ? cached : undefined;
};

export const getExplicitMock = (source: unknown) => {
  const mock = readExplicitMock(source);
  const choices: Choices | undefined = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  if (choices) {
    choices.explicitMocks ??= new Map();
    choices.explicitMocks.set(source, mock);
    if (usesFixture(mock)) {
      choices.fromFixture = true;
    }
  }
  return mock;
};

// Even a provider-only change can require a new child class. Wait for the next
// request to apply its choices to the active entries.
export const invalidateModuleSelections = (source: Type<unknown>) => {
  for (const selected of ngMocksUniverse.cacheDeclarations.values()) {
    const cached = getSelection(selected);
    if (cached?.choices.keptModules?.has(source)) {
      cached.refresh = true;
    }
  }
};

// A child can inherit the keep setting without an explicit resolution.
export const rememberKeptModule = (
  module: Type<unknown>,
  selected: Type<unknown>,
  choices: Choices | undefined = ngMocksUniverse.config.get('ngMocksGutsDependencies'),
) => {
  if (choices) {
    choices.keptModules ??= new Map();
    choices.keptModules.set(module, selected);
  }
};

// A direct override can arrive before TestBed registers the generated parent's children.
export const addModuleResolutions = (target: Type<unknown>, mocks: Map<Type<unknown>, Type<unknown>>) => {
  const selected = new Map<unknown, { key: unknown; value: unknown }>();
  getModuleResolutions(ngMocksUniverse.cacheDeclarations, getSourceOfMock(target), target)?.replay(selected);
  for (const { value } of selected.values()) {
    const original = readMockOf(value);
    if (original && isNgDef(value)) {
      mocks.set(original, value);
    }
  }
};

// Direct MockModule imports carry their own selections without a MockBuilder token.
export const getKeptModules = (targets: ReadonlySet<Type<unknown>>, source: Type<unknown>) => {
  for (const target of targets) {
    const kept = getSelection(target)?.choices.keptModules;
    if (kept?.has(source)) {
      // Late imports and re-exports must follow the actual mocked children of this graph.
      const mocks = new Map(kept);
      // An added import can refer to a separate direct MockModule in the same TestBed.
      for (const sibling of targets) {
        const original = readMockOf(sibling);
        if (original) {
          mocks.set(original, sibling);
        }
      }
      addModuleResolutions(target, mocks);
      return mocks;
    }
  }
  return undefined;
};

// A copied array still contains the generated entries. Carry only the explicit
// choices for each declaration and the providers on its own wrapper.
export const rememberGutsImport = (
  entry: object,
  optional: ReadonlyMap<unknown, unknown>,
  declaration = entry,
  tokens?: ReadonlySet<unknown>,
): void => {
  const resolutions: Choices = ngMocksUniverse.config.get('ngMocksDepsResolution');
  const selected = getSelection(declaration);
  const choices = getGutsChoices(entry) ?? new Map();
  for (const [def, choice] of resolutions) {
    if (!optional.has(def) && ((selected && selected.choices.get(def) === choice) || tokens?.has(def))) {
      choices.set(def, choice);
    }
  }
  if (choices.size > 0) {
    remember('ngMocksGutsChoices', entry, choices);
  }
};

// A direct lookup has no parent's skipMock flag. An unchanged import still
// belongs to the same keep policy while its explicit keep is active.
const isKept = (source: unknown, selected: unknown): boolean =>
  ngMocksUniverse.flags.has('skipMock') || (selected === source && ngMocksUniverse.getResolution(source) === 'keep');

export const rememberGutsList = (
  list: unknown[],
  entries: unknown[],
  choices: Choices | undefined = ngMocksUniverse.config.get('ngMocksGutsDependencies'),
): void => {
  if (choices) {
    choices.dependencies ??= new Map();
    // A grouped list only needs a flat snapshot when a cache entry will retain it.
    choices.dependencies.set(list, entries === list ? flatten(list) : entries);
  }
};

export const rememberGutsWrapper = (
  input: unknown,
  entry: ModuleEntry,
  choices: Choices | undefined = ngMocksUniverse.config.get('ngMocksGutsDependencies'),
): void => {
  if (choices) {
    choices.wrappers ??= new Map();
    choices.wrappers.set(input, entry);
  }
};

const includeLists = (parent: Choices, choices: Choices): void => {
  for (const [source, mock] of choices.explicitMocks ?? []) {
    parent.explicitMocks ??= new Map();
    parent.explicitMocks.set(source, mock);
  }
  if (choices.fromFixture) {
    parent.fromFixture = true;
  }
  if (choices.valueScope) {
    parent.valueScope = true;
  }
  if (choices.replacementOwner) {
    parent.replacementOwner = true;
  }
  for (const [module, selected] of choices.keptModules ?? []) {
    rememberKeptModule(module, selected, parent);
  }
  for (const [list, entries] of choices.dependencies ?? []) {
    rememberGutsList(list, entries, parent);
  }
  for (const [input, entry] of choices.wrappers ?? []) {
    rememberGutsWrapper(input, entry, parent);
  }
  for (const [list, entries] of choices.providers ?? []) {
    parent.providers ??= new Map();
    parent.providers.set(list, entries);
  }
  for (const [source, snapshot] of choices.remappedValues ?? []) {
    parent.remappedValues ??= new Map();
    parent.remappedValues.set(source, snapshot);
  }
};

const includeChoices = (parent: Choices, choices: Choices): void => {
  for (const [def, choice] of choices) {
    parent.set(def, choice);
  }
  includeLists(parent, choices);
};

const hasChangedPolicy = (choices: Choices, previous?: Set<AnyDeclaration<unknown>>): boolean => {
  for (const [source, mock] of choices.explicitMocks ?? []) {
    if (readExplicitMock(source) !== mock) {
      return true;
    }
  }
  for (const [def, choice] of choices) {
    if (previous?.has(def) || choice !== ngMocksUniverse.getResolution(def)) {
      return true;
    }
  }
  return false;
};

const hasChangedLists = (choices: Choices): boolean => {
  // Compare raw entries first. A removed wrapper must stay idle and an unchanged
  // bare forward reference must not run again on a cache hit.
  for (const [list, entries] of choices.dependencies ?? []) {
    if (hasChangedEntries(flatten(list), entries)) {
      return true;
    }
  }
  // A forward reference can change either the wrapper or its module. Check both
  // before reading providers from a displaced or excluded wrapper.
  for (const [input, entry] of choices.wrappers ?? []) {
    const current = resolveModuleEntry(input);
    if (current.value !== entry.value || current.token !== entry.token) {
      return true;
    }
    if (entry.hostAliases) {
      const { inputs, outputs } = getHostAliases(current);
      if (
        hasChangedEntries(inputs, entry.hostAliases.inputs) ||
        hasChangedEntries(outputs, entry.hostAliases.outputs)
      ) {
        return true;
      }
    }
  }
  // A cached parent also owns the provider lists of its generated imports and declarations.
  for (const [list, entries] of choices.providers ?? []) {
    if (hasChangedList(list, entries)) {
      return true;
    }
  }
  return false;
};

// A sibling can reuse a previous selection without resolving its dependencies again.
export const reuseGutsSelection = <T>(source: unknown, result: T): T => {
  const { config } = ngMocksUniverse;
  const parent: Choices | undefined = config.get('ngMocksGutsDependencies');
  if (parent) {
    ngMocksUniverse.getResolution(source);
    const selection = getSelection(result);
    if (selection) {
      includeChoices(parent, selection.choices);
    }
  }
  return result;
};

// Only an earlier sibling can supply a selection outside this module's graph.
// The resolver appends keys in order. Avoid copying them for every import.
const usesSiblingValue = (
  resolver: CoreDefStack<AnyDeclaration<unknown>, unknown>,
  count: number,
  references?: Set<unknown>,
) => {
  if (references && count) {
    for (const def of resolver.keys()) {
      if (references.has(def)) {
        return true;
      }
      count -= 1;
      if (!count) {
        break;
      }
    }
  }
  return false;
};

// Keep generated classes available to getMockedNgDefOf until a request changes
// the decisions that affected their dependencies.
export default <T extends object | undefined>(source: unknown, resolve: (previous?: T) => T): T => {
  const { config } = ngMocksUniverse;
  // MockBuilder already isolates its declaration cache for the duration of a build.
  if (config.has('ngMocksRequestedProviders')) {
    return resolve();
  }

  const cacheDeclarations = getDeclarationCache(source);
  const selected = cacheDeclarations.get(source);
  const cached = getSelection(selected);
  const resolver: CoreDefStack<AnyDeclaration<unknown>, unknown> = config.get('mockNgDefResolver');
  // Capture actual lookups so aliases and wrapper recipes never need a second forwardRef call.
  const current: Choices = new Map();
  const parent: Choices | undefined = config.get('ngMocksGutsDependencies');
  // Only top-level entries of a guts request share unrelated modules' choices.
  // Nested imports replay the selections owned by their cached parent.
  const previous = parent ? undefined : new Set(resolver.keys());
  const beforeModule = resolver.size;
  const explicit = !parent && !config.has('ngMocksDepsResolution');
  current.useFixture = parent ? parent.useFixture : explicit;
  config.set('ngMocksGutsDependencies', current);
  try {
    let reuse: T | undefined;
    if (cached) {
      const { choices, scoped, skipMock, refresh } = cached;
      const changed =
        scoped ||
        (choices.valueScope && !explicit) ||
        skipMock !== isKept(source, selected) ||
        hasChangedPolicy(choices, previous) ||
        // On refresh, resolve the active lists without visiting providers on removed imports.
        (!refresh && hasChangedLists(choices)) ||
        (choices.remappedValues && hasChangedValues(choices.remappedValues));
      // The parent can supply an owner for a classic replacement. Reuse an identical resolved import list.
      if (refresh || choices.replacementOwner || changed) {
        if (!changed) {
          reuse = selected;
        }
        cacheDeclarations.delete(source);
        current.useFixture = false;
        current.clear();
      } else {
        includeLists(current, choices);
      }
    }
    // Providers can depend on an earlier sibling or wait for the module's own imports.
    // Keep these classes available for lookup without reusing them in isolation.
    const pending = resolver.afterImports;
    const before = pending?.length;
    const result = resolve(reuse);
    if (result) {
      // The class still owns the previously installed copies, not the provisional ones.
      if (result === reuse) {
        current.remappedValues = cached!.choices.remappedValues;
      }
      current.valueScope ||= usesSiblingValue(resolver, beforeModule, current.valueReferences);
      let scoped = pending?.length !== before;
      if (previous) {
        for (const def of current.keys()) {
          if (previous.has(def)) {
            scoped = true;
            break;
          }
        }
      }
      remember('ngMocksGutsCache', result, {
        choices: current,
        scoped: scoped || (!explicit && !!current.valueScope),
        skipMock: isKept(source, result),
        // Resolving the same class through its module keeps an earlier direct request visible to sibling providers.
        explicit: explicit || (!!cached && cached.explicit && result === selected),
      });
    }

    return result;
  } finally {
    if (parent) {
      includeChoices(parent, current);
      config.set('ngMocksGutsDependencies', parent);
    } else {
      config.delete('ngMocksGutsDependencies');
    }
  }
};
