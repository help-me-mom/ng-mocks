import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { AnyDeclaration, Type } from '../common/core.types';
import { getSourceOfMock, readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { getHostAliases, ModuleEntry, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getModuleResolutions } from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import { hasChangedValues, TrackedValues } from '../mock-service/helper.replace-with-mocks';

import { hasChangedList, ProviderSource } from './clone-providers';

interface Choices extends Map<AnyDeclaration<unknown>, string | undefined> {
  owner?: object;
  request?: Choices;
  siblings?: { kept: object[]; original: Map<object, unknown>; resolutions: Choices };
  dependencies?: Map<unknown[], unknown[]>;
  wrappers?: Map<unknown, ModuleEntry>;
  providers?: Map<ProviderSource, ModuleEntry[]>;
  remappedValues?: TrackedValues;
  keptModules?: Map<Type<unknown>, Type<unknown>>;
  replacementOwner?: boolean;
}

type Selection = { choices: Choices; scoped: boolean; skipMock: boolean; refresh?: boolean };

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

// Keep choices for real siblings on the array. Superseding a tagged import drops its own choices.
export const rememberGutsImports = (
  metadata: { imports: object[]; declarations: object[]; providers: object[] },
  resolutions: Choices,
  owned: ReadonlyMap<object, object | undefined>,
): void => {
  const remaining: Choices = new Map(resolutions);
  const kept: object[] = [];
  const original = new Map<object, unknown>();
  for (const entry of metadata.imports) {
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
    remaining.siblings = { kept, original, resolutions };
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
};

const getSelection = (target: unknown): Selection | undefined =>
  ngMocksUniverse.config.get('ngMocksGutsCache')?.get(target);

export const wasKept = (source: unknown) => getSelection(ngMocksUniverse.cacheDeclarations.get(source))?.skipMock;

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

// Refreshing a kept child can create new provider recipes and wrappers for the
// same registrations. Compare captured inputs without calling getters.
type GeneratedEntry = ModuleEntry | { group: object; original: unknown[]; entries: unknown[] };
export const generatedEntries = getGlobalState('module:generatedEntries', () => new WeakMap<object, GeneratedEntry>());
const registrationKeys = ['value', 'token', 'module', 'recipe', 'multi', 'useClass', 'hasDeps', 'useExisting'] as const;

const sameRegistration = (before: unknown, after: unknown): boolean => {
  // The pending override still contains the raw forward reference. Use the resolution
  // from this build without calling the user factory again.
  const resolver = ngMocksUniverse.config.get('mockNgDefResolver');
  if (
    typeof before === 'function' &&
    resolver &&
    resolver.forwardRefs.has(before) &&
    resolver.forwardRefs.get(before) === after
  ) {
    return true;
  }
  const left = before && typeof before === 'object' ? generatedEntries.get(before) : undefined;
  const right = after && typeof after === 'object' ? generatedEntries.get(after) : undefined;
  if (right && 'group' in right && before === right.group) {
    return sameRegistrations(right.original, right.entries);
  }
  if (!left || !right) {
    return false;
  }
  // TestBed removes whole groups. Keep the original grouping and compare its resolved members.
  if ('group' in left || 'group' in right) {
    return (
      'group' in left &&
      'group' in right &&
      left.group === right.group &&
      sameRegistrations(left.entries, right.entries)
    );
  }
  for (const key of registrationKeys) {
    if (left[key] !== right[key]) {
      return false;
    }
  }
  if (left.hostAliases && right.hostAliases) {
    return (
      sameRegistrations(left.hostAliases.inputs, right.hostAliases.inputs) &&
      sameRegistrations(left.hostAliases.outputs, right.hostAliases.outputs)
    );
  }
  // A bare class follows the active import even when the source recipe is unchanged.
  return (
    Object.getOwnPropertyDescriptor(before, 'useClass')?.value ===
      Object.getOwnPropertyDescriptor(after, 'useClass')?.value &&
    (!left.wrapper || sameRegistrations(left.providers, right.providers))
  );
};

const hasChangedEntries = (current: unknown[] = [], previous: unknown[] = [], generated = false): boolean => {
  if (current.length !== previous.length) {
    return true;
  }
  for (let index = 0; index < current.length; index += 1) {
    if (current[index] !== previous[index] && (!generated || !sameRegistration(current[index], previous[index]))) {
      return true;
    }
  }
  return false;
};

export const sameRegistrations = (before?: unknown[], after?: unknown[]): boolean =>
  !hasChangedEntries(before, after, true);

const hasChangedPolicy = (choices: Choices, previous?: Set<AnyDeclaration<unknown>>): boolean => {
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

// Keep generated classes available to getMockedNgDefOf until a request changes
// the decisions that affected their dependencies.
export default <T extends object | undefined>(source: unknown, resolve: (previous?: T) => T): T => {
  const { config, cacheDeclarations } = ngMocksUniverse;
  // MockBuilder already isolates its declaration cache for the duration of a build.
  if (config.has('ngMocksRequestedProviders')) {
    return resolve();
  }

  const selected = cacheDeclarations.get(source);
  const cached = getSelection(selected);
  const resolver: CoreDefStack<AnyDeclaration<unknown>, unknown> = config.get('mockNgDefResolver');
  // Capture actual lookups so aliases and wrapper recipes never need a second forwardRef call.
  const current: Choices = new Map();
  const parent: Choices | undefined = config.get('ngMocksGutsDependencies');
  // Only top-level entries of a guts request share unrelated modules' choices.
  // Nested imports replay the selections owned by their cached parent.
  const previous = parent ? undefined : new Set(resolver.keys());
  config.set('ngMocksGutsDependencies', current);
  try {
    let reuse: T | undefined;
    if (cached) {
      const { choices, scoped, skipMock, refresh } = cached;
      const changed =
        scoped ||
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
      let scoped = pending?.length !== before;
      if (previous) {
        for (const def of current.keys()) {
          if (previous.has(def)) {
            scoped = true;
            break;
          }
        }
      }
      remember('ngMocksGutsCache', result, { choices: current, scoped, skipMock: isKept(source, result) });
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
