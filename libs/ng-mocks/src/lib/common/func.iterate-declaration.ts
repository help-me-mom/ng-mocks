import collectDeclarations, { supportsHostInheritance } from '../resolve/collect-declarations';

import coreConfig from './core.config';
import { flatten } from './core.helpers';
import { AnyDeclaration } from './core.types';
import { getModuleProviders, resolveModuleEntry, withMockResolver } from './func.resolve-module-entry';

// TestBed can recompile a base with its hosts excluded. Global cleanup must still visit them.
const declaredHosts = (source: object, local: unknown[] = []) => {
  const hosts = [...local];
  for (
    let parent = Object.getPrototypeOf(source);
    parent && parent !== Function.prototype;
    parent = Object.getPrototypeOf(parent)
  ) {
    const base = collectDeclarations(parent);
    hosts.unshift(...(base.Component?.hostDirectives ?? base.Directive?.hostDirectives ?? []));
  }
  return hosts;
};

const iterator = (
  source: AnyDeclaration<unknown>,
  callback: (source: AnyDeclaration<unknown>) => void,
  scanned: Set<unknown>,
): void => {
  if (typeof source !== 'function') {
    return;
  }
  const meta = collectDeclarations(source);
  for (const decorator of meta.decorators) {
    // A Service is categorized as Injectable, but its metadata is stored under Service.
    const decoratorMeta = decorator === 'Injectable' ? (meta.Injectable ?? meta.Service) : meta[decorator];
    for (const key of coreConfig.dependencies) {
      const dependencies =
        key === 'hostDirectives' &&
        (decorator === 'Component' || decorator === 'Directive') &&
        supportsHostInheritance()
          ? declaredHosts(source, decoratorMeta[key])
          : decoratorMeta[key];
      if (!dependencies) {
        continue;
      }
      const entries = flatten(dependencies);
      for (const entry of entries) {
        const registration = resolveModuleEntry(entry);
        // Each wrapper contributes providers even if we already visited the module.
        const providers = getModuleProviders(registration);
        if (providers && !scanned.has(providers)) {
          scanned.add(providers);
          flatten(providers, entries);
        }
        const declaration = registration.token;
        if ((!declaration && declaration !== '') || scanned.has(declaration)) {
          continue;
        }
        scanned.add(declaration);
        callback(declaration);
        iterator(declaration, callback, scanned);
      }
    }
  }
};

export default (source: AnyDeclaration<unknown>, callback: (entry: AnyDeclaration<unknown>) => void) =>
  withMockResolver(() => iterator(source, callback, new Set()));
