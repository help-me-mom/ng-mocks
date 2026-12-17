import { Component, DebugNode, forwardRef } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { flatten } from '../common/core.helpers';
import getViewEngineProvider, { getElementDefinition } from '../common/func.get-view-engine-provider';
import { isNgDef } from '../common/func.is-ng-def';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import funcParseProviderTokensDirectives, {
  getDirectiveTokens,
  getIvyDirectives,
} from './func.parse-provider-tokens-directives';

interface ProviderCompiler {
  providerOverridesByToken: Map<unknown, unknown>;
  defCleanupOps: Array<{ fieldName: string; object: { type: unknown } }>;
}

interface ProviderGroup {
  recipes: unknown[];
  overrides?: Map<unknown, unknown>;
}

const isForwardReference = (key: unknown) =>
  typeof key === 'function' && Object.getOwnPropertyDescriptor(key, '__forward_ref__')?.value === forwardRef;

// An unrelated value, factory or alias can share an inherited object.
// Class providers create their own local instance.
const createsInstance = (provider: unknown, primitive: boolean): boolean =>
  typeof provider === 'function' ||
  (!!provider &&
    typeof provider === 'object' &&
    !('useExisting' in provider) &&
    (primitive || !('useFactory' in provider || 'useValue' in provider)));

const getRecipes = (directives: unknown[]) => {
  const providers = new Map<unknown, ProviderGroup>();
  const viewProviders = new Map<unknown, ProviderGroup>();
  for (const owner of directives) {
    const override = typeof owner === 'function' && resolveTemplateOverride(owner, isNgDef(owner, 'c'), true);
    const meta: Component | undefined = override || funcParseProviderTokensDirectives(owner);
    const regular = meta?.providers;
    const view = meta?.viewProviders;
    if (regular?.length) {
      providers.set(owner, { recipes: flatten<unknown>(regular) });
    }
    if (view?.length) {
      viewProviders.set(owner, { recipes: flatten<unknown>(view) });
    }
  }

  // TestBed records which resolver it patched on each directive. Other directives keep their own order.
  const { compiler } = getTestBed() as unknown as { compiler: ProviderCompiler };
  if ((providers.size > 0 || viewProviders.size > 0) && compiler.providerOverridesByToken.size > 0) {
    for (const { fieldName, object } of compiler.defCleanupOps) {
      const groups =
        fieldName === 'providersResolver'
          ? providers
          : fieldName === 'viewProvidersResolver'
            ? viewProviders
            : undefined;
      const group = groups?.get(object.type);
      if (group) {
        group.overrides = compiler.providerOverridesByToken;
      }
    }
  }
  return { providers, viewProviders };
};

// Ivy exposes resolved tokens. Match the recipes without evaluating getters or forward references again.
const matchProviders = (tokens: unknown[], groups: Map<unknown, ProviderGroup>) => {
  const available = new Set(tokens);
  const references = new Set<unknown>();
  const entries = [];
  let ordered = true;
  let dynamicCount = 0;
  for (const { recipes, overrides } of groups.values()) {
    // TestBed can move a replaced getter to the end of this declaration's providers.
    const order = { firstGetter: tokens.length, moved: false };
    for (const provider of recipes) {
      const descriptor: PropertyDescriptor | undefined =
        provider && typeof provider === 'object'
          ? helperExtractPropertyDescriptor(provider, 'provide')
          : { value: provider };
      const key: unknown = descriptor?.value;
      const getter = descriptor?.get;
      const slot = getter || isForwardReference(key) ? dynamicCount : undefined;
      if (slot === undefined) {
        // Replaced and multi providers share one slot. Their order cannot affect the remaining keys.
        available.delete(key);
      } else {
        // A reference to the whole recipe can also return an array.
        ordered = ordered && provider !== key;
        if (getter && slot < order.firstGetter) {
          order.firstGetter = slot;
        }
        // Each getter can return a different token, even on instances of the same class.
        references.add(getter ? descriptor : key);
        dynamicCount += 1;
      }
      entries.push({ key, provider, slot, order, overrides });
    }
  }

  const slots = [...available];
  const remaining =
    tokens.length === 1 ? tokens[0] : references.size === 1 && slots.length === 1 ? slots[0] : undefined;
  return { entries, remaining, slots, ordered: ordered && dynamicCount === slots.length };
};

const getProviders = (tokens: unknown[], groups: Map<unknown, ProviderGroup>) => {
  const registered = new Map<unknown, unknown>();
  if (groups.size === 0) {
    return registered;
  }
  const { entries, remaining, slots, ordered } = matchProviders(tokens, groups);
  // The last registration wins. Walk backwards to detect a moved getter before matching earlier keys.
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const { key, provider, slot, order, overrides } = entries[index];
    let token = key;
    if (slot !== undefined && ordered) {
      token = slots[slot];
      if (slot > order.firstGetter && overrides?.has(token)) {
        order.moved = true;
      }
      if (order.moved && slot >= order.firstGetter) {
        continue;
      }
    } else if (slot !== undefined) {
      token = provider === key ? undefined : remaining;
    }
    if (token === undefined) {
      // An opaque recipe can replace any earlier registration.
      break;
    }
    if (!registered.has(token)) {
      // TestBed replaces providers by their original token before Ivy resolves forward references.
      const override = overrides?.get((key ?? token) || provider);
      registered.set(token, override ?? provider);
    }
  }
  return registered;
};

// An alias can leave this node and still target a provider on its structural parent.
export default (node: DebugNode, token: unknown, instance: unknown): boolean | { target: unknown } => {
  const elDef = getElementDefinition(node.injector);
  if (elDef) {
    // View Engine stores the resolved target of a TypeUseExistingProvider.
    const remaining = new Set(node.providerTokens);
    let includePrivate = true;
    while (remaining.delete(token)) {
      const entry = getViewEngineProvider(elDef, token, includePrivate);
      if (!entry || !(entry.flags & 2048)) {
        return !!entry;
      }
      // Only a PrivateProvider can resolve its dependency from viewProviders.
      includePrivate = !!(entry.flags & 8192);
      token = entry.provider.deps[0].token;
    }
    return { target: token };
  }
  const primitive = instance === null || (typeof instance !== 'object' && typeof instance !== 'function');
  const ivy = getIvyDirectives(node);
  if (!ivy) {
    return primitive;
  }
  const directives = getDirectiveTokens(node);
  const all = node.providerTokens;
  const tokens = all.slice(0, all.length - directives.length);
  let slot = tokens.indexOf(token);
  if (token !== undefined && slot === -1) {
    return true;
  }
  // Ivy registers view providers first. Public and private registrations can each own the same token.
  const { providers: publicRecipes, viewProviders } = getRecipes(directives);
  const privateCount = viewProviders.size > 0 ? ivy.viewProviderCount(all.length) : 0;
  const privateTokens = tokens.slice(0, privateCount);
  const publicTokens = privateCount ? tokens.slice(privateCount) : tokens;
  const regular = getProviders(publicTokens, publicRecipes);
  const view = getProviders(privateTokens, viewProviders);
  const start = ivy.node.directiveStart - tokens.length;
  // Ivy retains the multi factory in its blueprint. Reading the recipe could invoke a getter again.
  const isMulti = (index: number) => !!ivy.view && Array.isArray(ivy.view[1].blueprint[start + index].multi);
  // Ivy has already resolved forwarded aliases. Inspect visible slots without running user code again.
  const hasInstance = (includePrivate: boolean): boolean => {
    for (let index = includePrivate ? 0 : privateCount; index < all.length; index += 1) {
      if (!Object.is(ivy.instance(start + index), instance)) {
        continue;
      }
      const owners = index < privateCount ? view : regular;
      if (index >= tokens.length || isMulti(index) || createsInstance(owners.get(all[index]), primitive)) {
        return true;
      }
    }
    return false;
  };
  // A forwarded target on the child can only see the container's public providers.
  if (token === undefined) {
    return hasInstance(false);
  }
  // Follow local aliases until the chain leaves this node. Multi registrations
  // create a local array even if a member is inherited.
  while (slot !== -1) {
    if (Array.isArray(instance) && isMulti(slot)) {
      return true;
    }
    const providers = slot < privateCount ? view : regular;
    if (!providers.has(token)) {
      // Keep a registered primitive without rerunning a forward reference to its recipe.
      return primitive;
    }
    const provider = providers.get(token);
    providers.delete(token);
    const alias = typeof provider !== 'function' && helperExtractPropertyDescriptor(provider, 'useExisting');
    if (!alias) {
      return true;
    }
    token = alias.value;
    if (alias.get || isForwardReference(token)) {
      return hasInstance(providers === view) || { target: undefined };
    }
    // A public alias cannot see private providers, even on the same host.
    slot = tokens.indexOf(token, providers === view ? 0 : privateCount);
  }
  return directives.indexOf(token) !== -1 && tokens.indexOf(token) === -1 ? true : { target: token };
};
