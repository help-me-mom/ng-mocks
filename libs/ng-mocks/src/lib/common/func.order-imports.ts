import { getSourceOfMock } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';

// Resolve each module once, then replay each wrapper in its original position.
export default <T>(imports: T[], requested: unknown[]): T[] => {
  const groups = new Map<unknown, T[]>();
  for (const entry of imports) {
    const source = getSourceOfMock(funcGetType(entry));
    const entries = groups.get(source) ?? [];
    entries.push(entry);
    groups.set(source, entries);
  }
  const ordered: T[] = [];
  for (const entry of requested) {
    const entries = groups.get(getSourceOfMock(funcGetType(entry)));
    if (!entries?.length) {
      continue;
    }
    if (isNgModuleDefWithProviders(entry) && entry.providers && isNgModuleDefWithProviders(entries[0])) {
      ordered.push(entries.shift()!);
    }
    while (entries.length > 0 && !isNgModuleDefWithProviders(entries[0])) {
      ordered.push(entries.shift()!);
    }
  }
  for (const entries of groups.values()) {
    ordered.push(...entries);
  }
  return ordered;
};
