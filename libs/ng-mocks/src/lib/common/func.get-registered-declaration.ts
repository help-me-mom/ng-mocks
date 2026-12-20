import { NgModule } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { flatten } from './core.helpers';
import coreReflectModuleResolve from './core.reflect.module-resolve';
import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { getComponentAnnotation } from './func.reflect-component-type';
import {
  createModuleResolver,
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

export const getRegisteredDeclaration = (source: Type<unknown>, includePrivate = true): Type<unknown> | undefined => {
  if (templateDeclarations.has(source)) {
    return source;
  }
  const internal: Type<unknown>[] = [];
  const visited = new Set<Type<unknown>>();
  let resolveModule: ReturnType<typeof createModuleResolver> | undefined;
  const search = (queue: Type<unknown>[]) => {
    let mock: Type<unknown> | undefined;
    for (let index = 0; index < queue.length; index += 1) {
      const declaration = queue[index];
      if (declaration === source) {
        return source;
      }
      if (readMockOf(declaration) === source) {
        // A generated selector inherits the mock marker. It belongs to its own wrapper.
        if (getTemplateMiddleware(Object.getPrototypeOf(declaration)) !== declaration) {
          mock ??= declaration;
        }
        continue;
      }
      // Looking for module exports must leave unrelated JIT components uncompiled.
      if (visited.has(declaration) || getComponentAnnotation(declaration) || !isNgDef(declaration, 'm')) {
        continue;
      }
      visited.add(declaration);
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
  return search([...templateDeclarations]) ?? search(internal);
};

// A child injector can supply its own map. Only the current TestBed follows its later registrations.
export const getSelectedDeclaration = <T>(source: Type<T>, mocks?: ReadonlyMap<Type<T>, Type<T>>) => {
  const active =
    mocks && mocks === registered.mocks && typeof source === 'function' ? getRegisteredDeclaration(source) : undefined;
  return active ?? mocks?.get(source);
};

export const getRenderDeclaration = (source: Type<unknown>): Type<unknown> =>
  getRegisteredDeclaration(source, false) ?? source;
