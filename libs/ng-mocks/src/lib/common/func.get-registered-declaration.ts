import { NgModule } from '@angular/core';
import * as angularCore from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { getTestBedFixtures, isActiveFixture } from '../mock-helper/func.get-last-fixture';
import { getIvyDirectives } from '../mock-helper/func.parse-provider-tokens-directives';

import { flatten, getTestBedInjector } from './core.helpers';
import coreInjector from './core.injector';
import coreReflectModuleResolve from './core.reflect.module-resolve';
import { Type } from './core.types';
import { isForwardReference } from './func.extract-forward-ref';
import { readMockOf } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { getComponentAnnotation, isComponentPending } from './func.reflect-component-type';
import type { IvyScope } from './ng-mocks-ivy-scope';
import {
  createModuleResolver,
  getActiveComponent,
  getTemplateMiddleware,
  registered,
  templateDeclarations,
} from './ng-mocks-template-overrides';

interface Identifier {
  reference: Type<unknown>;
}

interface CompiledModule {
  declaredDirectives: Identifier[];
  declaredPipes: Identifier[];
  exportedDirectives: Identifier[];
  exportedPipes: Identifier[];
  importedModules: Array<{ type: Identifier }>;
  exportedModules: Array<{ type: Identifier }>;
}

interface Compilation {
  _testModuleRef?: unknown;
  _compiler?: { _compiler?: { _metadataResolver?: { _ngModuleCache?: Map<unknown, CompiledModule> } } };
}

// View Engine keeps the identities in the active compiler's module cache.
/* istanbul ignore next: Angular 5 through 11 compatibility suites */
const getLegacyModule = (bed: Compilation, type: Type<unknown>): NgModule | undefined => {
  const compiled = bed._compiler?._compiler?._metadataResolver?._ngModuleCache?.get(type);
  if (compiled) {
    const declarations = [];
    const exports = [];
    const imports = [];
    for (const entry of [...compiled.declaredDirectives, ...compiled.declaredPipes]) {
      declarations.push(entry.reference);
    }
    for (const entry of [...compiled.exportedDirectives, ...compiled.exportedPipes]) {
      exports.push(entry.reference);
    }
    for (const entry of compiled.importedModules) {
      imports.push(entry.type.reference);
    }
    for (const entry of compiled.exportedModules) {
      exports.push(entry.type.reference);
    }
    return { declarations, exports, imports };
  }
  return undefined;
};

// Angular has already resolved forward references. Re-reading the decorator can
// choose a different declaration from the one that compiled the active template.
const getCompiledModule = (type: Type<unknown> & { ɵmod?: NgModule }): NgModule | undefined => {
  const bed = getTestBed() as unknown as Compilation;
  /* istanbul ignore if: View Engine has no Ivy module definition */
  if (!('ɵmod' in type)) {
    return getLegacyModule(bed, type);
  }
  return bed._testModuleRef ? type.ɵmod : undefined;
};

const core: Partial<typeof angularCore> = { ...angularCore };

interface ModuleInjector {
  injectorDefTypes?: Set<Type<unknown>>;
}

// Angular already resolved module forward references when it built the injector.
const addResolvedModules = (internal: Type<unknown>[], injector?: ModuleInjector) => {
  for (const module of injector?.injectorDefTypes ?? []) {
    internal.push(module);
  }
};

type Declaration = Type<unknown> & { ɵcmp?: IvyScope; ɵdir?: IvyScope };

// Read the definitions Angular compiled for this TestBed. Repeating a host
// getter or resolving a forward reference again can select another directive.
const collectPrivateDeclarations = (type: Declaration, internal: Type<unknown>[], includeModules: () => void) => {
  const active = (getTestBed() as unknown as Compilation)._testModuleRef;
  const component = getComponentAnnotation(type);
  const definition = active && !isComponentPending(type, component) ? (type.ɵcmp ?? type.ɵdir) : undefined;
  for (const host of definition?.hostDirectives ?? []) {
    if (typeof host !== 'function') {
      internal.push(host.directive);
    }
  }
  // A precompiled standalone host has a view registry even without a JIT annotation.
  const view = definition?.standalone && definition.tView;
  if (view) {
    for (const entry of [...(view.directiveRegistry ?? []), ...(view.pipeRegistry ?? [])]) {
      internal.push(entry.type);
    }
  }
  // A dynamic component's private modules can live in its own injector.
  // Its compiled dependencies retain the same imports as a JIT annotation.
  const imports = component
    ? getActiveComponent(type, component).imports
    : definition?.standalone
      ? definition.dependencies
      : undefined;
  if (typeof imports === 'function') {
    // Never call a dependency factory again after the view was created.
    if (view) {
      includeModules();
    } else {
      internal.push(...imports());
    }
    return;
  }
  if (!imports?.length) {
    return;
  }
  // The view lists exported directives and pipes. Keep the modules that
  // supplied them without resolving the view's forward references again.
  for (const item of flatten(imports)) {
    if (!view) {
      internal.push(funcGetType(item));
    } else if (typeof item === 'function' && 'ɵmod' in item) {
      internal.push(item);
    } else if (isForwardReference(item)) {
      includeModules();
    }
  }
};

// TestBed can create a standalone root without importing it. Ivy records the
// component and its resolved host directives together, after ordinary providers.
const collectHost = (root: ReturnType<typeof getIvyDirectives>, internal: Type<unknown>[]) => {
  let component = false;
  if (root) {
    for (let index = root.node.directiveStart; index < root.node.directiveEnd; index += 1) {
      const declaration = root.declaration(index);
      if (declaration) {
        internal.push(declaration);
        component ||= 'ɵcmp' in declaration;
      }
    }
  }
  return component;
};

const collectFixtureHosts = (internal: Type<unknown>[], children = false) => {
  const injectors = children ? new Set<ModuleInjector>() : undefined;
  for (const fixture of getTestBedFixtures()) {
    const root = isActiveFixture(fixture) && getIvyDirectives(fixture.debugElement);
    if (!root) {
      continue;
    }
    if (!injectors) {
      collectHost(root, internal);
      continue;
    }
    fixture.debugElement.queryAll(element => {
      // An outlet can supply a module, including private pipes that have no host node.
      if (collectHost(getIvyDirectives(element), internal) && core.EnvironmentInjector) {
        injectors.add(coreInjector(core.EnvironmentInjector, element.injector));
      }
      return false;
    });
  }
  for (const injector of injectors ?? []) {
    addResolvedModules(internal, injector);
  }
};

export const getRegisteredDeclaration = (
  source: Type<unknown>,
  scope: 'public' | 'private' | 'active' = 'private',
  matchesSibling?: (candidate: Type<unknown>) => boolean,
): Type<unknown> | undefined => {
  if (!matchesSibling && templateDeclarations.has(source)) {
    return source;
  }
  const includePrivate = scope !== 'public';
  const internal: Type<unknown>[] = [];
  const hosts: Declaration[] = [];
  const visited = new Set<Type<unknown>>();
  // All standalone hosts in this search share the same active injectors.
  let included = false;
  const includeModules = () => {
    if (!included) {
      included = true;
      addResolvedModules(internal, getTestBedInjector() as ModuleInjector | undefined);
      for (const fixture of getTestBedFixtures()) {
        if (core.EnvironmentInjector && isActiveFixture(fixture)) {
          addResolvedModules(internal, coreInjector(core.EnvironmentInjector, fixture.debugElement.injector));
        }
      }
    }
  };
  let resolveModule: ReturnType<typeof createModuleResolver> | undefined;
  const search = (queue: Type<unknown>[]) => {
    let mock: Type<unknown> | undefined;
    for (let index = 0; index < queue.length; index += 1) {
      const declaration: Declaration = queue[index];
      if (matchesSibling ? declaration !== source && matchesSibling(declaration) : declaration === source) {
        return declaration;
      }
      if (!matchesSibling && readMockOf(declaration) === source) {
        // A generated selector inherits the mock marker. It belongs to its own wrapper.
        if (getTemplateMiddleware(Object.getPrototypeOf(declaration)) !== declaration) {
          mock ??= declaration;
        }
        continue;
      }
      if (visited.has(declaration)) {
        continue;
      }
      visited.add(declaration);
      // Inspect standalone imports without compiling an unrelated external JIT template.
      if ('ɵcmp' in declaration || 'ɵdir' in declaration) {
        if (queue === internal) {
          collectPrivateDeclarations(declaration, internal, includeModules);
        } else if (includePrivate) {
          hosts.push(declaration);
        }
        continue;
      }
      if (!isNgDef(declaration, 'm')) {
        continue;
      }
      let metadata = getCompiledModule(declaration);
      if (!metadata || !Array.isArray(metadata.exports)) {
        resolveModule ??= createModuleResolver();
        metadata = resolveModule(declaration, coreReflectModuleResolve(declaration));
      }
      for (const item of flatten(metadata.exports ?? [])) {
        queue.push(funcGetType(item));
      }
      if (includePrivate) {
        for (const item of flatten([metadata.declarations ?? [], metadata.imports ?? []])) {
          internal.push(funcGetType(item));
        }
      }
    }
    return mock;
  };
  // Only public declarations are in scope for the test template. Mapping and
  // dynamic creation can also use a private declaration when there is no public match.
  const visible = search([...templateDeclarations]);
  if (visible || !includePrivate) {
    return visible;
  }
  // A public match takes precedence without evaluating unrelated private imports.
  for (const host of hosts) {
    collectPrivateDeclarations(host, internal, includeModules);
  }
  collectFixtureHosts(internal);
  const resolved = search(internal);
  if (resolved || scope !== 'active') {
    return resolved;
  }
  // An outlet can attach a standalone component outside the host's imports.
  // Only explicit mock lookup needs to search live children. Dynamic creation
  // must not scan earlier siblings for each component it adds.
  internal.length = 0;
  collectFixtureHosts(internal, true);
  return search(internal);
};

// A child injector can supply its own map. Only the current TestBed follows its later registrations.
export const getSelectedDeclaration = <T>(source: Type<T>, mocks?: ReadonlyMap<Type<T>, Type<T>>) => {
  const active =
    mocks && mocks === registered.mocks && typeof source === 'function' ? getRegisteredDeclaration(source) : undefined;
  return active ?? mocks?.get(source);
};

export const getRenderDeclaration = (source: Type<unknown>): Type<unknown> =>
  getRegisteredDeclaration(source, 'public') ?? source;
