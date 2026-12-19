import { NgModule } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import coreReflectMeta from '../common/core.reflect.meta';
import { Type } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import { resolveImport, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getActiveModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse, { getDeclarationConfig, getGlobalState } from '../common/ng-mocks-universe';

// A standalone host must import a module for a classic declaration.
const replacementModules = getGlobalState('module:replacements', () => new WeakMap<Type<unknown>, Type<unknown>>());

const getEntries = (meta: NgModule) => flatten<unknown>([meta.exports ?? [], meta.imports ?? []]);

const hasImports = (type: unknown): type is Type<unknown> => isNgDef(type, 'm') || isNgDef(type, 'c');

const getMetadata = (type: Type<unknown>): NgModule => {
  const metadata = coreReflectMeta(type);
  return isNgDef(type, 'm') ? getActiveModule(type, metadata) : metadata;
};

const getImports = (metadata: NgModule) => flatten<unknown>(metadata.imports ?? []);

const containsDeclaration = (entries: unknown[] | undefined, declaration: unknown) => {
  for (const entry of flatten<unknown>(entries ?? [])) {
    if (resolveModuleEntry(entry).token === declaration) {
      return true;
    }
  }
  return false;
};

const declaresReplacement = (original: NgModule, active: NgModule, declaration: unknown) => {
  const removed = new Set(getImports(original));
  for (const entry of getImports(active)) {
    removed.delete(entry);
  }
  const pending = [...removed];
  for (let index = 0; index < pending.length; index += 1) {
    const { token } = resolveModuleEntry(pending[index]);
    if (!isNgDef(token, 'm')) {
      continue;
    }
    const metadata = coreReflectMeta(token);
    if (containsDeclaration(metadata.declarations, declaration)) {
      return true;
    }
    for (const child of getImports(metadata)) {
      if (!removed.has(child)) {
        removed.add(child);
        pending.push(child);
      }
    }
  }
  return false;
};

// Angular also verifies the imports on the original decorator. A removed
// owner would still declare the replacement alongside its new module.
export const removedReplacementOwner = (original: NgModule, active: NgModule) => {
  for (const [source, selected] of ngMocksUniverse.builtDeclarations) {
    if (
      ngMocksUniverse.getResolution(source) === 'replace' &&
      isStandalone(source) &&
      !isStandalone(selected) &&
      declaresReplacement(original, active, selected)
    ) {
      return true;
    }
  }
  return false;
};

const getBuilderModules = () => {
  const owners = new Set<Type<unknown>>();
  for (const [owner, mode] of ngMocksUniverse.config.get('ngMocksDepsResolution')) {
    if ((mode === 'keep' || mode === 'replace') && hasImports(owner)) {
      owners.add(mode === 'replace' ? ngMocksUniverse.getBuildDeclaration(owner) : owner);
    }
  }
  return owners;
};

// Direct mocks have no builder selections. Discover kept siblings without
// loading unrelated global registrations or providers from excluded imports.
const getDirectModules = () => {
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  // An overridden declaration may return a fresh metadata object on each read.
  const pending = new Set<Type<unknown>>();
  const owners = new Set<Type<unknown>>();
  const visit = (meta: NgModule) => {
    for (const entry of getEntries(meta)) {
      const { token } = resolveModuleEntry(entry);
      const mode = ngMocksUniverse.getResolution(token);
      if (mode === 'exclude') {
        continue;
      }
      const selected = mode === 'replace' ? ngMocksUniverse.getBuildDeclaration(token) : token;
      if (isNgDef(selected, 'm') && (mode === 'keep' || mode === 'replace')) {
        owners.add(selected);
      } else if (hasImports(selected)) {
        pending.add(selected);
      }
    }
  };
  visit(resolver.rootModule!);
  for (const child of pending) {
    visit(getMetadata(child));
  }
  return owners;
};

// Provider overrides can give the owner a generated subclass. Select it
// through the same resolver as the kept parent, even if the child comes first.
const resolveKeptModule = (owner: Type<unknown>, resolve?: (def: Type<unknown>) => Type<unknown>) => {
  if (!resolve) {
    return resolveImport(owner);
  }
  const { flags } = ngMocksUniverse;
  const skip = flags.has('skipMock');
  flags.add('skipMock');
  try {
    return resolve(owner);
  } finally {
    if (!skip) {
      flags.delete('skipMock');
    }
  }
};

export default (declaration: Type<unknown>, resolve?: (def: Type<unknown>) => Type<unknown>) => {
  const direct = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  if (direct) {
    direct.replacementOwner = true;
  }
  // An import can load the declaring module without re-exporting it.
  const owners = direct ? getDirectModules() : getBuilderModules();
  const pending = [...owners];
  for (let index = 0; index < pending.length; index += 1) {
    const owner = pending[index];
    const metadata = getMetadata(owner);
    // Import the declaring module. A parent that only re-exports the replacement
    // can still be resolving this consumer.
    if (
      containsDeclaration(metadata.declarations, declaration) &&
      (getDeclarationConfig(owner)?.exportAll ||
        getDeclarationConfig(declaration)?.export ||
        containsDeclaration(metadata.exports, declaration))
    ) {
      return resolveKeptModule(owner, resolve);
    }
    for (const entry of getEntries(metadata)) {
      const { token } = resolveModuleEntry(entry);
      if (hasImports(token) && !owners.has(token)) {
        const mode = ngMocksUniverse.getResolution(token);
        if (!mode || mode === 'keep') {
          owners.add(token);
          pending.push(token);
        }
      }
    }
  }
  let module = replacementModules.get(declaration);
  if (!module) {
    class ReplacementModule {}
    NgModule({ declarations: [declaration], exports: [declaration] })(ReplacementModule);
    module = ReplacementModule;
    replacementModules.set(declaration, module);
  }
  return module;
};
