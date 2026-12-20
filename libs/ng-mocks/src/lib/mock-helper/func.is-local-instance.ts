import { Component, DebugNode, ElementRef, TemplateRef, ViewContainerRef } from '@angular/core';

import { flatten, isReference } from '../common/core.helpers';
import { isForwardReference } from '../common/func.extract-forward-ref';
import getViewEngineProvider, { getElementDefinition } from '../common/func.get-view-engine-provider';
import { isNgDef } from '../common/func.is-ng-def';
import {
  getObservedProviders,
  getOriginalProvider,
  getProviderAlias,
  getResolvedAliases,
} from '../common/ng-mocks-provider-aliases';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import funcParseProviderTokensDirectives, {
  getDirectiveStart,
  getIvyDirectives,
  NodeInjector,
} from './func.parse-provider-tokens-directives';

// Providers and user-supplied references can expose getters for the same fields.
const readValue = (target: object, key: string): unknown => helperExtractPropertyDescriptor(target, key)?.value;

// An unrelated value, factory or alias can share an inherited object.
// Class providers create their own local instance.
const createsInstance = (provider: unknown, primitive: boolean): boolean =>
  typeof provider === 'function' ||
  (!!provider &&
    typeof provider === 'object' &&
    !getProviderAlias(provider) &&
    (primitive || !('useFactory' in provider || 'useValue' in provider)));

export const getRecipes = (directives: unknown[], template: object, start: number, end: number) => {
  const providers: unknown[] = [];
  const viewProviders: unknown[] = [];
  let observed = directives.length > 0;
  let observedView = true;
  for (const owner of directives) {
    const override = typeof owner === 'function' && resolveTemplateOverride(owner, isNgDef(owner, 'c'), true);
    const meta: Component | undefined = override || funcParseProviderTokensDirectives(owner);
    const registered = getObservedProviders(template, owner, false, start, end);
    const privateList = getObservedProviders(template, owner, true, start, end);
    const regular = registered ?? meta?.providers;
    const view = privateList ?? meta?.viewProviders;
    if (regular?.length) {
      observed &&= !!registered;
      flatten(regular, providers);
    }
    if (view?.length) {
      observedView &&= !!privateList;
      flatten(view, viewProviders);
    }
  }
  return { providers, viewProviders, observed, observedView };
};

// Ivy exposes resolved tokens. Match the recipes without evaluating getters or forward references again.
const matchProviders = (tokens: unknown[], recipes: unknown[]) => {
  const available = new Set(tokens);
  const references = new Set<unknown>();
  const entries = [];
  let ordered = true;
  let dynamicCount = 0;
  for (const recipe of recipes) {
    const registration = getOriginalProvider(recipe);
    const provider = registration?.provider ?? recipe;
    const descriptor: PropertyDescriptor | undefined =
      provider && typeof provider === 'object'
        ? helperExtractPropertyDescriptor(provider, 'provide')
        : { value: provider };
    const key: unknown = registration?.token ?? descriptor?.value;
    const getter = !registration && descriptor?.get;
    const slot = getter || isForwardReference(key) ? dynamicCount : undefined;
    if (slot === undefined) {
      // Replaced and multi providers share one slot. Their order cannot affect the remaining keys.
      available.delete(key);
    } else {
      // A reference to the whole recipe can also return an array.
      ordered = ordered && provider !== key;
      // Each getter can return a different token, even on instances of the same class.
      references.add(getter ? descriptor : key);
      dynamicCount += 1;
    }
    entries.push({ key, provider: registration?.selected ?? provider, slot });
  }

  const slots = [...available];
  const remaining =
    tokens.length === 1 ? tokens[0] : references.size === 1 && slots.length === 1 ? slots[0] : undefined;
  return { entries, remaining, slots, ordered: ordered && dynamicCount === slots.length };
};

// Several forwarded keys can share one multi slot. Only separate them when the factory count agrees.
const matchSingles = (tokens: unknown[], recipes: unknown[], multiCount: (index: number) => number, offset: number) => {
  const singles = [];
  let count = 0;
  for (let index = 0; index < tokens.length; index += 1) {
    const size = multiCount(offset + index);
    if (size) {
      count += size;
    } else {
      singles.push(tokens[index]);
    }
  }
  if (count) {
    const regular = [];
    for (const input of recipes) {
      const recipe = getOriginalProvider(input)?.provider ?? input;
      // A forwarded recipe can hide a multi entry and make a singleton getter look like its flag.
      if (isForwardReference(recipe)) {
        return matchProviders(tokens, recipes);
      }
      const multi = typeof recipe === 'function' ? undefined : helperExtractPropertyDescriptor(recipe, 'multi');
      if (!multi?.value && !multi?.get) {
        regular.push(input);
      }
    }
    if (regular.length + count === recipes.length) {
      return matchProviders(singles, regular);
    }
  }
  return matchProviders(tokens, recipes);
};

const getProviders = (
  tokens: unknown[],
  recipes: unknown[],
  multiCount: (index: number) => number,
  aliases?: ReturnType<typeof getResolvedAliases>,
  offset = 0,
) => {
  const registered = new Map<unknown, unknown>();
  if (recipes.length === 0) {
    return registered;
  }
  const { entries, remaining, slots, ordered } =
    recipes.length > tokens.length
      ? matchSingles(tokens, recipes, multiCount, offset)
      : matchProviders(tokens, recipes);
  for (const { key, provider, slot } of entries) {
    let token = key;
    if (slot !== undefined) {
      token = ordered ? slots[slot] : provider === key ? undefined : remaining;
    }
    if (token === undefined) {
      registered.clear();
    } else {
      registered.set(token, provider);
    }
  }
  // Angular only runs the active alias factory. An opaque recipe elsewhere
  // in the list cannot replace a registration that has already resolved.
  if (aliases) {
    for (const [key, provider] of aliases) {
      registered.set(key, provider);
    }
  }
  return registered;
};

// An alias can leave this node and still target a provider on its structural parent.
export default (
  node: DebugNode,
  token: unknown,
  instance: unknown,
  all: unknown[],
  injector: NodeInjector,
): boolean | { target: unknown } => {
  const elDef = getElementDefinition(injector);
  if (elDef) {
    // View Engine stores the resolved target of a TypeUseExistingProvider.
    const remaining = new Set(all);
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
  if (!injector._tNode) {
    return !isReference(instance);
  }
  const boundary = getDirectiveStart(injector._tNode, all.length);
  let slot = all.indexOf(token);
  // A directive is local unless an earlier provider uses the same token.
  if (token !== undefined && (slot === -1 || slot >= boundary)) {
    return true;
  }
  const primitive = !isReference(instance);
  const ivy = getIvyDirectives(node)!;
  const directives = all.slice(boundary);
  const tokens = all.slice(0, boundary);
  // Ivy registers view providers first. Public and private registrations can each own the same token.
  const end = ivy.node.directiveStart;
  const start = end - tokens.length;
  const {
    providers: publicRecipes,
    viewProviders,
    observed,
    observedView,
  } = getRecipes(directives, ivy.view?.[1] ?? ivy.node, start, end);
  const privateCount = viewProviders.length > 0 ? ivy.viewProviderCount(all.length) : 0;
  const privateTokens = tokens.slice(0, privateCount);
  const publicTokens = privateCount ? tokens.slice(privateCount) : tokens;
  // Ivy retains the multi factory in its blueprint. Reading the recipe could invoke a getter again.
  const multiCount = (index: number) => ivy.view?.[1]?.blueprint?.[start + index]?.multi?.length ?? 0;
  const publicAliases = getResolvedAliases(ivy.view, ivy.node, false);
  const privateAliases = getResolvedAliases(ivy.view, ivy.node, true);
  const regular = getProviders(publicTokens, publicRecipes, multiCount, publicAliases, privateCount);
  const view = getProviders(privateTokens, viewProviders, multiCount, privateAliases);
  // Ivy has already resolved forwarded aliases. Inspect visible slots without running user code again.
  const hasInstance = (includePrivate: boolean): boolean => {
    for (let index = includePrivate ? 0 : privateCount; index < all.length; index += 1) {
      if (!Object.is(ivy.instance(start + index), instance)) {
        continue;
      }
      const owners = index < privateCount ? view : regular;
      if (index >= tokens.length || multiCount(index) || createsInstance(owners.get(all[index]), primitive)) {
        return true;
      }
    }
    // The injector is specific to one occurrence of the node in an embedded view.
    if (!primitive && readValue(instance, '_tNode') === ivy.node && readValue(instance, '_lView') === ivy.view) {
      return true;
    }
    // Native references have no provider slot. The host slot holds the container
    // even when it wraps a component view.
    if (instance instanceof ViewContainerRef) {
      const container = readValue(instance, '_lContainer');
      return !!container && container === ivy.instance(ivy.node.index);
    }
    const ref = instance instanceof TemplateRef ? readValue(instance, 'elementRef') : instance;
    return ref instanceof ElementRef && readValue(ref, 'nativeElement') === node.nativeNode;
  };
  // A forwarded target on the child can only see the container's public providers.
  if (token === undefined) {
    return hasInstance(false);
  }
  // Follow local aliases until the chain leaves this node. Multi registrations
  // create a local array even if a member is inherited.
  while (slot !== -1) {
    if (Array.isArray(instance) && multiCount(slot)) {
      return true;
    }
    const providers = slot < privateCount ? view : regular;
    // A structural parent can be checked before its own factory has run.
    const resolved = Object.is(ivy.instance(start + slot), instance);
    const tracked = providers === view ? observedView : observed;
    if (!providers.has(token)) {
      // A pending container can still resolve an alias to an inherited primitive.
      return tracked ? resolved : primitive;
    }
    const provider = providers.get(token) as object;
    providers.delete(token);
    const aliases = providers === view ? privateAliases : publicAliases;
    const alias = typeof provider !== 'function' && getProviderAlias(provider, aliases?.get(token));
    if (!alias) {
      return true;
    }
    token = alias.get || isForwardReference(alias.value) ? undefined : alias.value;
    if (token === undefined) {
      // Another provider on a pending container can hold the same primitive.
      return (resolved && hasInstance(providers === view)) || { target: undefined };
    }
    // A public alias cannot see private providers, even on the same host.
    slot = tokens.indexOf(token, providers === view ? 0 : privateCount);
  }
  // A private provider cannot hide the attached directive from a public alias.
  return directives.indexOf(token) === -1 ? { target: token } : true;
};
