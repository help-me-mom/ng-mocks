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

const isForwardReference = (key: unknown) =>
  typeof key === 'function' && Object.getOwnPropertyDescriptor(key, '__forward_ref__')?.value === forwardRef;

// An unrelated value, factory or alias can share an inherited object.
// Class providers and multi registrations create their own local instance or array.
const createsInstance = (provider: unknown, primitive: boolean): boolean =>
  typeof provider === 'function' ||
  (!!provider &&
    typeof provider === 'object' &&
    (!!helperExtractPropertyDescriptor(provider, 'multi')?.value ||
      (!('useExisting' in provider) && (primitive || !('useFactory' in provider || 'useValue' in provider)))));

const getRecipes = (directives: unknown[]) => {
  const providers: unknown[] = [];
  let viewProviders: Component['viewProviders'];
  for (const owner of directives) {
    const override = typeof owner === 'function' && resolveTemplateOverride(owner, isNgDef(owner, 'c'), true);
    const meta: Component | undefined = override || funcParseProviderTokensDirectives(owner);
    providers.push(meta?.providers ?? []);
    viewProviders = meta?.viewProviders ?? viewProviders;
  }
  const recipes = flatten<unknown>(providers);
  const viewStart = recipes.length;
  flatten<unknown>(viewProviders ?? [], recipes);
  return { recipes, viewStart };
};

// Ivy exposes resolved tokens. Match the recipes without evaluating getters or forward references again.
const getProviders = (tokens: unknown[], directives: unknown[]) => {
  const { compiler } = getTestBed() as unknown as { compiler: { providerOverridesByToken: Map<unknown, unknown> } };
  const available = new Set(tokens);
  const tokenCount = available.size;
  const references = new Set<unknown>();
  const regular = new Map<unknown, unknown>();
  const view = new Map<unknown, unknown>();
  const { recipes, viewStart } = getRecipes(directives);
  const viewCount = recipes.length - viewStart;
  let ordered = recipes.length === tokens.length;
  const entries = recipes.map((provider, index) => {
    // Ivy registers view providers first. Match each slot only when all known keys agree.
    const privateProvider = index >= viewStart;
    const slot = tokens[privateProvider ? index - viewStart : viewCount + index];
    const descriptor: PropertyDescriptor | undefined =
      provider && typeof provider === 'object'
        ? helperExtractPropertyDescriptor(provider, 'provide')
        : { value: provider };
    // Replacing a provider leaves one slot. A token getter can only name the sole registered token.
    const key: unknown = descriptor?.get && tokenCount === 1 ? tokens[0] : descriptor?.value;
    if (isForwardReference(key)) {
      // A reference to the whole recipe can also return an array.
      ordered = ordered && provider !== key;
      references.add(key);
    } else {
      ordered = ordered && !!descriptor && (!!descriptor.get || key === slot);
    }
    if (key === undefined) {
      // An opaque registration can account for any remaining token.
      available.clear();
    } else {
      available.delete(key);
    }
    return { key, provider, slot, registered: privateProvider ? view : regular };
  });

  const forwarded =
    tokenCount === 1 ? tokens[0] : references.size === 1 && available.size === 1 ? [...available][0] : undefined;
  for (const { key, provider, slot, registered } of entries) {
    const fallback = references.has(key) ? (provider === key ? undefined : forwarded) : key;
    const token = ordered ? slot : fallback;
    if (token === undefined) {
      // This recipe can replace an earlier one. Fall back to the parent comparison.
      regular.clear();
      view.clear();
    } else {
      // TestBed replaces public providers by their original token before Ivy resolves forward references.
      const override =
        registered === regular ? compiler.providerOverridesByToken.get((key ?? token) || provider) : undefined;
      registered.set(token, override ?? provider);
    }
  }
  return { regular, view };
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
  if (token !== undefined && tokens.indexOf(token) === -1) {
    return true;
  }
  const { regular, view } = getProviders(tokens, directives);
  // Ivy has already resolved forwarded aliases. Inspect visible slots without running user code again.
  const hasInstance = (includePrivate: boolean): boolean => {
    const privateCount = ivy.viewProviderCount(all.length);
    const start = ivy.node.directiveStart - tokens.length;
    return all.some((key, index) => {
      const owners = index < privateCount ? view : regular;
      if ((owners === view && !includePrivate) || !Object.is(ivy.instance(start + index), instance)) {
        return false;
      }
      return index >= tokens.length || createsInstance(owners.get(key), primitive);
    });
  };
  // A forwarded target on the child can only see the container's public providers.
  if (token === undefined) {
    return hasInstance(false);
  }
  // Without a matching recipe, retain the registered primitive without rerunning a forward reference.
  if (!view.has(token) && !regular.has(token)) {
    return primitive;
  }
  // Follow local aliases until the chain leaves this node. Multi registrations
  // create a local array even if a member is inherited.
  let providers = view;
  while (providers.has(token) || regular.has(token)) {
    // A public alias cannot see private providers, even on the same host.
    if (!providers.has(token)) {
      providers = regular;
    }
    const provider = providers.get(token);
    providers.delete(token);
    const alias = typeof provider !== 'function' && helperExtractPropertyDescriptor(provider, 'useExisting');
    if (!alias || helperExtractPropertyDescriptor(provider, 'multi')?.value) {
      return true;
    }
    token = alias.value;
    if (alias.get || isForwardReference(token)) {
      return hasInstance(providers === view) || { target: undefined };
    }
  }
  return directives.indexOf(token) !== -1 && tokens.indexOf(token) === -1 ? true : { target: token };
};
