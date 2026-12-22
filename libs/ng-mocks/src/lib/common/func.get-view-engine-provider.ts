import { Injector } from '@angular/core';

type Providers = Record<
  string,
  { parent: unknown; nodeIndex: number; flags: number; provider: { token: unknown; deps: Array<{ token: unknown }> } }
>;
interface ElementDefinition {
  element: { publicProviders: Providers; allProviders?: Providers };
  parent?: ElementDefinition;
}

export const getElementDefinition = (injector: Injector) => (injector as { elDef?: ElementDefinition | null }).elDef;

// View Engine ignores injection flags on Injector.get. Both maps can contain
// ancestor providers. The private map can also shadow a public provider.
export default (elDef: ElementDefinition, token: unknown, includePrivate = true) => {
  const { publicProviders, allProviders = {} } = elDef.element;
  for (const providers of includePrivate ? [allProviders, publicProviders] : [publicProviders]) {
    for (const key of Object.keys(providers)) {
      const entry = providers[key];
      if (entry.parent === elDef && entry.provider.token === token) {
        return entry;
      }
    }
  }
  return undefined;
};
