import { flatten } from '../common/core.helpers';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getOriginalProvider, getResolvedAliases } from '../common/ng-mocks-provider-aliases';
import { getToken } from '../common/ng-mocks-test-bed-providers';

export default (list: unknown[], resolved?: ReturnType<typeof getResolvedAliases>, owners: object[] = []) => {
  const sources = new Map<unknown, object>();
  // Angular tries explicit providers first, then declarations on the same
  // element. A local declaration stops the lookup before a module fallback.
  for (const owner of owners) {
    sources.set(owner, owner);
  }
  for (const provider of flatten(list)) {
    if (typeof provider === 'function') {
      const entry = resolveModuleEntry(provider, false);
      sources.set(entry.token, entry.value);
    } else {
      const token = getOriginalProvider(provider)?.token ?? funcExtractForwardRef(getToken(provider));
      sources.set(token, resolved?.get(token) ?? (provider as object));
    }
  }
  return sources;
};
