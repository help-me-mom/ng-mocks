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

// TestBed can patch only public providers. Its restore list records which resolvers actually changed.
const getOverrides = (compiler: ProviderCompiler, directives: unknown[], field: string) => {
  for (const { fieldName, object } of compiler.defCleanupOps) {
    if (fieldName === field && directives.indexOf(object.type) !== -1) {
      return compiler.providerOverridesByToken;
    }
  }
  return undefined;
};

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
    flatten<unknown>(meta?.providers ?? [], providers);
    viewProviders = meta?.viewProviders ?? viewProviders;
  }
  return { providers, viewProviders: flatten<unknown>(viewProviders ?? []) };
};

// Ivy exposes resolved tokens. Match the recipes without evaluating getters or forward references again.
const getProviders = (tokens: unknown[], recipes: unknown[], overrides?: Map<unknown, unknown>) => {
  const registered = new Map<unknown, unknown>();
  if (recipes.length === 0) {
    return registered;
  }
  const available = new Set(tokens);
  const references = new Set<unknown>();
  const entries = [];
  let ordered = recipes.length === tokens.length;
  let firstGetter = recipes.length;
  let lastMoved = -1;
  for (const provider of recipes) {
    const descriptor: PropertyDescriptor | undefined =
      provider && typeof provider === 'object'
        ? helperExtractPropertyDescriptor(provider, 'provide')
        : { value: provider };
    const key: unknown = descriptor?.value;
    const getter = descriptor?.get;
    const dynamic = !!getter || isForwardReference(key);
    if (dynamic) {
      // A reference to the whole recipe can also return an array.
      ordered = ordered && provider !== key;
      // TestBed moves a replaced getter to the end. Forwarded keys can hide that change in order.
      if (getter && firstGetter > entries.length) {
        firstGetter = entries.length;
      }
      if (entries.length > firstGetter && overrides?.has(tokens[entries.length])) {
        lastMoved = entries.length;
      }
      // Each getter can return a different token, even on instances of the same class.
      references.add(getter ? descriptor : key);
    } else {
      ordered = ordered && key === tokens[entries.length];
      available.delete(key);
    }
    entries.push({ key, provider, dynamic });
  }

  // Replacements and multi providers share slots. Only infer an unambiguous token.
  const remaining =
    tokens.length === 1 ? tokens[0] : references.size === 1 && available.size === 1 ? [...available][0] : undefined;
  for (let index = 0; index < entries.length; index += 1) {
    const { key, provider, dynamic } = entries[index];
    let token = key;
    if (ordered) {
      if (dynamic && index >= firstGetter && index <= lastMoved) {
        continue;
      }
      token = tokens[index];
    } else if (dynamic) {
      token = provider === key ? undefined : remaining;
    }
    if (token === undefined) {
      // This recipe can replace an earlier one. Fall back to the parent comparison.
      registered.clear();
    } else {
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
  if (token !== undefined && tokens.indexOf(token) === -1) {
    return true;
  }
  // Ivy registers view providers first. Public and private registrations can each own the same token.
  const { compiler } = getTestBed() as unknown as { compiler: ProviderCompiler };
  const { providers: publicRecipes, viewProviders } = getRecipes(directives);
  const privateCount = viewProviders.length > 0 ? ivy.viewProviderCount(all.length) : 0;
  const privateTokens = tokens.slice(0, privateCount);
  const publicTokens = privateCount ? tokens.slice(privateCount) : tokens;
  const overrides = compiler.providerOverridesByToken.size;
  const publicOverrides =
    publicRecipes.length > 0 && overrides ? getOverrides(compiler, directives, 'providersResolver') : undefined;
  const viewOverrides =
    privateCount && overrides ? getOverrides(compiler, directives, 'viewProvidersResolver') : undefined;
  const regular = getProviders(publicTokens, publicRecipes, publicOverrides);
  const view = getProviders(privateTokens, viewProviders, viewOverrides);
  // Ivy has already resolved forwarded aliases. Inspect visible slots without running user code again.
  const hasInstance = (includePrivate: boolean): boolean => {
    const start = ivy.node.directiveStart - tokens.length;
    for (let index = includePrivate ? 0 : privateCount; index < all.length; index += 1) {
      if (!Object.is(ivy.instance(start + index), instance)) {
        continue;
      }
      const owners = index < privateCount ? view : regular;
      if (index >= tokens.length || createsInstance(owners.get(all[index]), primitive)) {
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
  let providers = view;
  while (providers === view || providers.has(token)) {
    if (!providers.has(token)) {
      // An opaque private recipe still shadows the public provider for the same token.
      if (privateTokens.indexOf(token) !== -1) {
        return primitive;
      }
      // A public alias cannot see private providers, even on the same host.
      providers = regular;
      continue;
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
  // Keep a registered primitive without rerunning a forward reference to its recipe.
  if (publicTokens.indexOf(token) !== -1) {
    return primitive;
  }
  return directives.indexOf(token) !== -1 && tokens.indexOf(token) === -1 ? true : { target: token };
};
