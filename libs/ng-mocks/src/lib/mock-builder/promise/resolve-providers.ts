import funcGetType from '../../common/func.get-type';
import funcResolveProvider from '../../common/func.resolve-provider';

import { BuilderData, BuilderRequest } from './types';

// Resolve forward references before comparing the cache or deciding which aliases to keep.
export default ({ providers, ...data }: BuilderRequest): BuilderData => {
  const providerDef: BuilderData['providerDef'] = new Map();
  const resolved = new Map<object, object>();
  for (const entry of providers) {
    if ('remove' in entry) {
      providerDef.delete(entry.remove);
      continue;
    }

    const provider = funcResolveProvider(entry.provider, resolved);
    const provide = funcGetType(provider);
    if (provider !== provide && provider.multi) {
      const previous = providerDef.get(provide);
      providerDef.set(provide, [...(Array.isArray(previous) ? previous : []), provider]);
    } else {
      providerDef.set(provide, provider);
    }
  }

  return { ...data, providerDef };
};
