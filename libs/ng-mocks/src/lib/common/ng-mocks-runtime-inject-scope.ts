import type { RootDependencyPolicies } from '../mock-builder/promise/get-root-dependency-policies';

import { observeFormDeclaration } from './ng-mocks-form-declarations';
import withDeclarationInjector, { getPendingFactories } from './ng-mocks-runtime-inject-declaration';

export interface Construction {
  declaration?: object;
  node?: boolean;
  policy?: 'keep' | 'mock';
  parameters?: Set<unknown>;
  request?: unknown;
  published?: Set<unknown>;
}

// Angular reuses the same declaration factories and views when TestBed retains a module.
// Only construction state is shared. Each injector owns its provider records and mocks.
export interface DeclarationScope {
  definitions: Set<unknown>;
  nodeProviders: Set<object>;
  restorers: Array<() => void>;
  parameters: RootDependencyPolicies['constructorParameters'];
  observeNodeProviders: boolean;
  users: number;
  construction?: Construction;
  factoryOwner?: Construction;
}

export const createDeclarationScope = (): DeclarationScope => ({
  definitions: new Set(),
  nodeProviders: new Set(),
  restorers: [],
  parameters: new Map(),
  observeNodeProviders: false,
  users: 0,
});

export const runInDeclarationScope = (scope: DeclarationScope, factory: () => any, node = false): any => {
  const previous = scope.construction;
  scope.construction = { node };
  try {
    return factory();
  } finally {
    scope.construction = previous;
  }
};

// A component's providers can be created long after its own factory returns.
// Only the pending provider slots share the test-wide policy. Directives have their own settings.
const installNodeProviders = (scope: DeclarationScope, ...[view, node]: Parameters<typeof getPendingFactories>) => {
  for (const entry of getPendingFactories(view, node, node.directiveStart)) {
    if (scope.nodeProviders.has(entry)) {
      continue;
    }
    scope.nodeProviders.add(entry);
    const original = entry.factory;
    entry.factory = function (this: unknown, ...args: unknown[]) {
      return runInDeclarationScope(scope, () => original.apply(this, args), true);
    };
    scope.restorers.push(() => {
      entry.factory = original;
    });
  }
};

// A cached TView retains child factories, including those inside embedded templates.
// Compile a fresh view for this injector and restore the original during teardown.
export const resetDeclarationView = (declaration: unknown, scope: DeclarationScope): void => {
  const definition = (declaration as { ɵcmp?: { tView: unknown } }).ɵcmp;
  if (definition) {
    const previous = definition.tView;
    definition.tView = null;
    scope.restorers.push(() => {
      definition.tView = previous;
    });
  }
};

export const installDeclaration = (declaration: any, scope: DeclarationScope): void => {
  const definition = declaration.ɵcmp ?? declaration.ɵdir ?? declaration.ɵpipe;
  // A template override can compile a fresh definition for the same class.
  if (scope.definitions.has(definition)) {
    return;
  }
  scope.definitions.add(definition);
  // A TestBed flush replaces the injector. Its restoration must retain the
  // form listener observer even when the scope is first visited during rendering.
  if ('providersResolver' in definition) {
    observeFormDeclaration(declaration, definition, true);
  }
  const factoryDescriptor = Object.getOwnPropertyDescriptor(definition, 'factory') as PropertyDescriptor;
  // Compose with the active accessor factory when TestBed already installed one.
  const factory = factoryDescriptor.value ?? declaration.ɵfac;

  definition.factory = function (this: any, ...args: any[]): any {
    const previous = scope.construction;
    const parameters = scope.parameters.get(declaration);
    const owner: Construction = parameters ? { declaration, parameters: new Set(parameters) } : { declaration };
    scope.construction = owner;
    try {
      const create = () => factory.apply(this, args);
      const instance = parameters
        ? withDeclarationInjector(create, (token, get) => {
            const previousFactoryOwner = scope.factoryOwner;
            owner.request = token;
            owner.parameters!.add(token);
            scope.factoryOwner = owner;
            try {
              return get();
            } finally {
              owner.request = undefined;
              scope.factoryOwner = previousFactoryOwner;
            }
          })
        : create();
      if (scope.observeNodeProviders && definition.providersResolver) {
        installNodeProviders(scope, ...(args.slice(-2) as Parameters<typeof getPendingFactories>));
      }
      return instance;
    } finally {
      scope.construction = previous;
    }
  };

  scope.restorers.push(() => {
    Object.defineProperty(definition, 'factory', factoryDescriptor);
  });
};
