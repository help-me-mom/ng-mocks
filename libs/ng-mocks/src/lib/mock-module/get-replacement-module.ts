import { NgModule } from '@angular/core';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import coreReflectMeta from '../common/core.reflect.meta';
import { Type } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import { resolveImport, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getActiveComponent, getActiveModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse, { getDeclarationConfig, getGlobalState } from '../common/ng-mocks-universe';

import { getReplacementScope } from './replacement-templates';

// A standalone host must import a module for a classic declaration.
const replacementModules = getGlobalState('module:replacements', () => new WeakMap<Type<unknown>, Type<unknown>>());

interface ModuleScope {
  declarations?: unknown[];
  imports?: unknown[];
  exports?: unknown[];
}

const getEntries = (meta: ModuleScope) => flatten<unknown>([meta.exports ?? [], meta.imports ?? []]);

const hasImports = (type: unknown): type is Type<unknown> => isNgDef(type, 'm') || isNgDef(type, 'c');

const getMetadata = (type: Type<unknown>): ModuleScope => {
  const metadata = coreReflectMeta(type);
  return isNgDef(type, 'm') ? getActiveModule(type, metadata) : getActiveComponent(type, metadata);
};

const containsDeclaration = (entries: unknown[] | undefined, declaration: unknown) => {
  for (const entry of flatten<unknown>(entries ?? [])) {
    if (resolveModuleEntry(entry).token === declaration) {
      return true;
    }
  }
  return false;
};

const declaresReplacement = (imports: Set<unknown>, declarations: Set<unknown>, read = getMetadata) => {
  const pending = [...imports];
  for (let index = 0; index < pending.length; index += 1) {
    const { token } = resolveModuleEntry(pending[index]);
    if (!isNgDef(token, 'm')) {
      continue;
    }
    const metadata = read(token);
    for (const declaration of declarations) {
      if (
        containsDeclaration(metadata.declarations, declaration) ||
        containsDeclaration(metadata.imports, declaration)
      ) {
        return true;
      }
    }
    for (const child of getEntries(metadata)) {
      if (!imports.has(child)) {
        imports.add(child);
        pending.push(child);
      }
    }
  }
  return false;
};

// Angular also verifies the imports on the original decorator. A removed
// owner would still declare the replacement alongside its new module.
export const removedReplacementOwner = (original: NgModule, active: NgModule) => {
  const removed = new Set(getEntries(original));
  for (const entry of getEntries(active)) {
    removed.delete(entry);
  }
  for (const [source, selected] of ngMocksUniverse.builtDeclarations) {
    if (
      ngMocksUniverse.getResolution(source) === 'replace' &&
      !isStandalone(selected) &&
      declaresReplacement(new Set(removed), new Set([selected]), coreReflectMeta)
    ) {
      return true;
    }
  }
  return false;
};

const isExported = (owner: Type<unknown>, metadata: ModuleScope, declaration: unknown) =>
  getDeclarationConfig(owner)?.exportAll ||
  getDeclarationConfig(declaration)?.export ||
  containsDeclaration(metadata.exports, declaration);

// A supplied module can own another replacement. Resolve its declarations
// under the same policy even if Angular encounters that module first.
export const isReplacementOwner = (type: Type<unknown>) => {
  const { selected } = getReplacementScope();
  const declarations = new Set<unknown>();
  for (const candidate of selected.keys()) {
    if (!isNgDef(candidate, 'm') && !isStandalone(candidate)) {
      declarations.add(candidate);
    }
  }
  return selected.has(type) && declarations.size > 0 && declaresReplacement(new Set([type]), declarations);
};

// A late override can expose new exports. Isolate the consumer even when the owner
// currently exports only the replacement. A root-only replacement keeps its owner.
const hasExternalConsumer = (owner: Type<unknown>, sources: Set<unknown>) => {
  const consumers: Map<unknown, Set<unknown>> | undefined = ngMocksUniverse.config.get('ngMocksReplacementConsumers');
  if (!consumers) {
    return true;
  }
  for (const source of sources) {
    // initUniverse indexes every local and global replacement before traversal.
    for (const consumer of consumers.get(source)!) {
      if (consumer !== owner) {
        return true;
      }
    }
  }
  return false;
};

// A source module imports just the replacement. It cannot see the owner's
// other declarations, even when they have the same selector or pipe name.
export const sharedReplacement = (
  owner: Type<unknown>,
  metadata: ModuleScope,
  declaration: Type<unknown>,
  consumer = false,
) => {
  const scope = getReplacementScope();
  const target = scope.selected.get(declaration);
  if (!target) {
    return undefined;
  }
  // guts imports explicit keeps as supplied.
  const { config } = ngMocksUniverse;
  const supplied =
    config.get('ngMocksDepsResolution')?.get(owner) === 'keep' && !config.has('ngMocksModuleDefinitions');
  if (
    !target.module &&
    (!isExported(owner, metadata, declaration) || (!supplied && hasExternalConsumer(owner, target.sources)))
  ) {
    target.module = replacementModule(declaration);
    // A re-export can revisit this generated module while resolving the owner.
    config.get('mockNgDefResolver').set(target.module, target.module);
  }
  if (target.module && !consumer && isNgDef(declaration, 'c')) {
    target.owner = owner;
    scope.components.set(declaration, target);
  }
  return target.module;
};

const getBuilderModules = (optional?: ReadonlyMap<unknown, unknown>) => {
  const owners = new Set<Type<unknown>>();
  for (const [owner, mode] of ngMocksUniverse.config.get('ngMocksDepsResolution')) {
    if ((mode === 'keep' || mode === 'replace') && !optional?.has(owner) && hasImports(owner)) {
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
  const visit = (meta: ModuleScope) => {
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

interface OwnerOptions {
  consumer?: Type<unknown>;
  guts?: { optional: ReadonlyMap<unknown, unknown>; expose: Set<unknown> };
}

export const findReplacementOwner = (declaration: Type<unknown>, { consumer, guts }: OwnerOptions = {}) => {
  const direct = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  if (direct) {
    direct.replacementOwner = true;
  }
  // An import can load the declaring module without re-exporting it.
  const owners = direct ? getDirectModules() : getBuilderModules(guts?.optional);
  const pending = [...owners];
  for (let index = 0; index < pending.length; index += 1) {
    const owner = pending[index];
    const metadata = getMetadata(owner);
    // Import the declaring module. A parent that only re-exports the replacement
    // can still be resolving this consumer.
    if (containsDeclaration(metadata.declarations, declaration)) {
      if (owner === consumer) {
        // The original and the replacement must resolve to the same declaration.
        return sharedReplacement(owner, metadata, declaration);
      }
      if (guts) {
        // A kept import already declares the replacement, even through a
        // re-export. Only a private declaration needs an extra export.
        if (!isExported(owner, metadata, declaration)) {
          guts.expose.add(declaration);
          ngMocksUniverse.config.get('ngMocksDepsResolution').set(declaration, 'keep');
        }
        return owner;
      }
      const shared = sharedReplacement(owner, metadata, declaration, true);
      if (shared) {
        return shared;
      }
      return resolveImport(owner);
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
  return undefined;
};

const replacementModule = (declaration: Type<unknown>) => {
  let module = replacementModules.get(declaration);
  if (!module) {
    class ReplacementModule {}
    NgModule({ declarations: [declaration], exports: [declaration] })(ReplacementModule);
    module = ReplacementModule;
    replacementModules.set(declaration, module);
  }
  return module;
};

const getReplacementModule = (declaration: Type<unknown>) =>
  findReplacementOwner(declaration) ?? replacementModule(declaration);

export default getReplacementModule;
