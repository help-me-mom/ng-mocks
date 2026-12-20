import type { ModuleEntry } from './func.resolve-module-entry';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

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

export const hasChangedEntries = (current: unknown[] = [], previous: unknown[] = [], generated = false): boolean => {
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
