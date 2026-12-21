import { Injector, NgModuleRef } from '@angular/core';
import * as angularCore from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { getTestBedInjector } from '../common/core.helpers';
import coreInjector from '../common/core.injector';
import { getElementDefinition } from '../common/func.get-view-engine-provider';
import { getRegisteredProviders } from '../common/ng-mocks-module-providers';
import { getResolvedAliases } from '../common/ng-mocks-provider-aliases';
import { getProviderStart, getViewLayout } from '../common/ng-mocks-runtime-inject-declaration';
import { getOutletChain, readInjectorField } from '../mock-helper/func.get-from-node-injector';
import { getRecipes } from '../mock-helper/func.is-local-instance';

import nodeProviders from './helper.node-providers';

const core: Record<string, unknown> = { ...angularCore };

interface ProviderNode {
  directiveStart: number;
  directiveEnd: number;
  providerIndexes: number;
  parent?: ProviderNode;
}

interface DeclarationView extends Record<number, unknown> {
  9: Injector;
  1: { firstChild: { index: number }; data: Array<{ type: object }>; declTNode?: ProviderNode };
}

interface LegacyView {
  root: { ngModule: { injector: Injector } };
  parent?: LegacyView;
  parentNodeDef?: { parent?: ReturnType<typeof getElementDefinition> };
}

interface LegacyToken {
  identifier?: { reference: unknown };
  value?: string;
}

interface LegacyProvider {
  token: LegacyToken;
  useClass?: { reference: unknown };
  useExisting?: LegacyToken;
  useFactory?: { reference: unknown };
  useValue: unknown;
}

interface LegacyDeclaration {
  providers: LegacyProvider[];
  viewProviders: LegacyProvider[];
}

// View Engine resolves keys and applies TestBed overrides before merging public and private providers.
// Read each owner's compiled recipes without running getters or forward references again.
// istanbul ignore next: View Engine compatibility suites
const appendLegacyProviders = (list: unknown[], providers: LegacyProvider[]) => {
  for (const { token, useClass, useExisting, useFactory, useValue } of providers) {
    const provide = token.identifier?.reference ?? token.value;
    if (useClass) {
      list.push({ provide, useClass: useClass.reference });
    } else if (useExisting) {
      list.push({ provide, useExisting: useExisting.identifier?.reference ?? useExisting.value });
    } else if (useFactory) {
      list.push({ provide, useFactory: useFactory.reference });
    } else {
      list.push({ provide, useValue });
    }
  }
};

// istanbul ignore next: View Engine compatibility suites
const legacyParents = (injector: Injector, lists: Sources, privateProviders: boolean) => {
  const bed = getTestBed() as unknown as {
    _compiler?: { _compiler?: { _metadataResolver?: { _directiveCache: Map<unknown, LegacyDeclaration> } } };
  };
  const declarations = bed._compiler?._compiler?._metadataResolver?._directiveCache;
  let view = (injector as { view?: LegacyView }).view;
  const environment = view?.root.ngModule.injector;
  let node = getElementDefinition(injector);
  while (view) {
    if (!node) {
      node = view.parentNodeDef?.parent;
      view = view.parent;
      privateProviders = true;
    }
    while (node) {
      const { publicProviders } = node.element;
      const owners: object[] = [];
      const providers: unknown[] = [];
      const viewProviders: unknown[] = [];
      for (const key of Object.keys(publicProviders)) {
        const entry = publicProviders[key];
        if (entry.parent === node && entry.flags & 16_384) {
          const owner = entry.provider.token;
          if (typeof owner === 'function') {
            owners.push(owner);
          }
          const compiled = declarations?.get(owner);
          if (compiled) {
            appendLegacyProviders(providers, compiled.providers);
            appendLegacyProviders(viewProviders, compiled.viewProviders);
          } else {
            const recipes = getRecipes([owner], node, 0, 0);
            providers.push(...recipes.providers);
            viewProviders.push(...recipes.viewProviders);
          }
        }
      }
      if (privateProviders) {
        lists.push({ providers: nodeProviders(viewProviders) });
      }
      lists.push({ providers: nodeProviders(providers, undefined, owners) });
      privateProviders = false;
      node = node.parent;
    }
  }
  return environment;
};

const getHost = (view: DeclarationView) => {
  if (view[1].declTNode) {
    return view[1].declTNode;
  }
  const candidate = view[5] as ProviderNode;
  // istanbul ignore if: earlier Ivy places the host one slot later
  if (!candidate || candidate.directiveStart === undefined) {
    // An embedded view can store a synthetic host. Follow the declaration
    // container back to the template, even when the view has moved.
    const container = view[17];
    if (Array.isArray(container) && container[1] === true && container[6]?.tViews === view[1]) {
      return container[6];
    }
    return view[6] as ProviderNode;
  }
  return candidate;
};

export type ProviderLocation = { privateProviders: boolean } & (
  { view: DeclarationView; node: ProviderNode } | { injector: Injector }
);

interface Scope {
  providers: Map<unknown, object>;
  owner?: ProviderLocation;
}

type Sources = Scope[];

interface Lookup {
  lists: Sources;
  privateProviders: boolean;
  visited: Set<Injector>;
}

interface LocalInjector extends Injector {
  parent?: LocalInjector;
}

const appendEnvironment = (lookup: Lookup, current?: LocalInjector) => {
  while (current) {
    /* istanbul ignore if: View Engine component injector */
    if (getElementDefinition(current)) {
      current = legacyParents(current, lookup.lists, lookup.privateProviders);
      continue;
    }
    const providers = getRegisteredProviders(current);
    if (!providers) {
      // A module parent can be a host node or an empty Injector.create.
      appendInjector(lookup, current, true);
      return;
    }
    lookup.lists.push({ providers });
    // View Engine and early Ivy expose the parent on NgModuleRef.
    /* istanbul ignore next: legacy NgModuleRef */
    current = current.parent ?? readInjectorField(current, '_parent');
  }
};

const getOutlets = (view: DeclarationView) => {
  const outlets = new Map<DeclarationView, Injector>();
  while (true) {
    const { parent, embedded } = getViewLayout(view);
    if (!parent) {
      return outlets;
    }
    // Older Ivy views can have a template node in the same slot.
    if (embedded < view[1].firstChild.index && view[embedded]) {
      outlets.set(view, view[embedded] as Injector);
    }
    view = parent as DeclarationView;
  }
};

const appendNode = (lists: Sources, view: DeclarationView, node: ProviderNode, privateList?: Sources) => {
  const owners: object[] = [];
  for (let index = node.directiveStart; index < node.directiveEnd; index += 1) {
    owners.push(view[1].data[index].type);
  }
  const recipes = getRecipes(owners, view[1], getProviderStart(node), node.directiveStart);
  if (privateList) {
    privateList.push({
      providers: nodeProviders(recipes.viewProviders, getResolvedAliases(view, node, true)),
      owner: { view, node, privateProviders: true },
    });
  }
  lists.push({
    providers: nodeProviders(recipes.providers, getResolvedAliases(view, node, false), owners),
    owner: { view, node, privateProviders: false },
  });
};

// An outlet or dynamic component can receive an Injector.create chain, a node
// injector, or both. Inspect registrations only. Calling get can run user code.
const appendInjector = (lookup: Lookup, injector: Injector, embedded: boolean) => {
  const { lists, visited } = lookup;
  if (visited.has(injector)) {
    return;
  }
  visited.add(injector);
  const { chain, current } = getOutletChain(injector);
  for (const entry of chain) {
    const providers = getRegisteredProviders(entry);
    if (providers) {
      lists.push({ providers, owner: { injector: entry, privateProviders: lookup.privateProviders } });
    }
  }
  // Early Ivy exposes NgModuleRef as the last injector in the chain.
  /* istanbul ignore if: early Ivy compatibility suites */
  if (readInjectorField(current, '_r3Injector')) {
    appendEnvironment(lookup, current);
    return;
  }
  // RouterOutlet delegates the page's dependencies to its host node.
  const owner =
    readInjectorField(current, 'route') && readInjectorField(current, 'childContexts')
      ? readInjectorField(current, 'parent')
      : current;
  const node = readInjectorField(owner, '_tNode');
  if (node) {
    const environment = appendView(lookup, readInjectorField(owner, '_lView'), node);
    // A template outlet asks its injector for the complete lookup. A dynamic
    // component checks only the supplied nodes before its own environment.
    if (embedded) {
      appendEnvironment(lookup, environment);
    }
  }
};

const appendView = (lookup: Lookup, view: DeclarationView, node?: ProviderNode): Injector | undefined => {
  const outlets = getOutlets(view);
  const fallback: Sources = [];
  let { privateProviders } = lookup;
  while (true) {
    while (node) {
      if (node.directiveStart >= 0) {
        // Angular first checks each node with Self up to the last outlet.
        // On a miss it repeats the normal walk across component views.
        const visible = outlets.size > 0 ? lookup.privateProviders : privateProviders;
        const privateList = visible ? lookup.lists : privateProviders ? fallback : undefined;
        appendNode(lookup.lists, view, node, privateList);
      }
      privateProviders = false;
      node = node.parent;
    }
    const { parent } = getViewLayout(view);
    if (!parent) {
      // Angular's ChainedInjector checks the element before the environment.
      const element = readInjectorField(view[9], 'injector');
      /* istanbul ignore else: legacy component factories can supply an unchained injector */
      if (element) {
        appendInjector(lookup, element, false);
      }
      // Earlier chained injectors keep the module in a closure.
      /* istanbul ignore next: early Ivy compatibility suites */
      return readInjectorField(view[9], 'parentInjector') ?? coreInjector(NgModuleRef, view[9])?.injector;
    }
    const outlet = outlets.get(view);
    if (outlet) {
      appendInjector(lookup, outlet, true);
      outlets.delete(view);
      if (outlets.size === 0) {
        lookup.lists.push(...fallback);
      }
    }
    node = getHost(view);
    view = parent as DeclarationView;
    privateProviders = true;
  }
};

export default (injector: Injector, privateProviders: boolean, owner?: ProviderLocation) => {
  const current = injector as { _tNode?: ProviderNode; _lView?: DeclarationView };
  const scopes: Sources = [];
  // Direct module requests have access to their parent host's view providers.
  const lookup = {
    lists: scopes,
    privateProviders: owner?.privateProviders ?? (!current._lView || privateProviders),
    visited: new Set<Injector>(),
  };
  let environment: Injector | undefined;
  if (owner && 'injector' in owner) {
    appendInjector(lookup, owner.injector, true);
    return scopes;
  }
  const view = owner?.view ?? current._lView;
  if (view) {
    environment = appendView(lookup, view, owner?.node ?? current._tNode);
  } else {
    environment = legacyParents(injector, scopes, privateProviders);
  }
  // Injector.create may inherit EnvironmentInjector. Its own registrations
  // still take precedence, including before TestBed publishes the module.
  if (!environment && getRegisteredProviders(injector)) {
    environment = injector;
  }
  /* istanbul ignore next: Angular 5 through 13 use the module injector directly */
  const moduleInjector = core.EnvironmentInjector
    ? (environment ?? coreInjector(core.EnvironmentInjector, injector))
    : (environment ?? getTestBedInjector() ?? injector);
  appendEnvironment(lookup, moduleInjector);
  return scopes;
};
