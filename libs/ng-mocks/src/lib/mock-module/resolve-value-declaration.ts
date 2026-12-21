import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { Type } from '../common/core.types';
import { hasDeclarationMetadata } from '../common/func.get-ng-type';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { resolveModuleEntry, withMockResolver } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { getExplicitMock } from '../mock/check-guts-cache';
import { MockDeclaration } from '../mock-declaration/mock-declaration';
import collectDeclarations from '../resolve/collect-declarations';
import resolveHostDirectives from '../resolve/resolve-host-directives';

// A value can precede its declaration. Index declarations only on the first
// unresolved reference. Never treat a provider token as a declaration.
const indexDeclarations = (roots: Iterable<unknown>) => {
  const declarations = new Map<unknown, Type<unknown>>();
  const seen = new Set(roots);
  const pending = [...seen];
  const enqueue = (input: unknown) => {
    if (!seen.has(input)) {
      seen.add(input);
      pending.push(input);
    }
  };
  for (let index = 0; index < pending.length; index += 1) {
    const input = pending[index];
    if (input && typeof input === 'object' && 'provide' in input) {
      continue;
    }
    const { token } = resolveModuleEntry(input);
    if (!isNgDef(token)) {
      continue;
    }
    const choice = ngMocksUniverse.getResolution(token);
    if (choice && choice !== 'mock') {
      continue;
    }
    declarations.set(readMockOf(token) ?? token, token);
    const { NgModule, Component, Directive } = collectDeclarations(token);
    const hosts = Component || Directive ? resolveHostDirectives(token, true) : undefined;
    const children = NgModule ? [NgModule.declarations, NgModule.imports] : [Component?.imports, hosts];
    for (const child of flatten<unknown>(children)) {
      enqueue(child);
    }
    // A re-exported declaration belongs to its import, which may be kept.
    for (const child of flatten<unknown>(NgModule?.exports ?? [])) {
      const { token: exported } = resolveModuleEntry(child);
      if (isNgDef(exported, 'm')) {
        enqueue(exported);
      }
    }
  }
  return declarations;
};

// A kept settings module must not change the provider policy of the mock it references.
export const withMockedDependencies = <T>(resolve: () => T) => {
  const kept = ngMocksUniverse.flags.delete('skipMock');
  try {
    return resolve();
  } finally {
    if (kept) {
      ngMocksUniverse.flags.add('skipMock');
    }
  }
};

export const createValueLookup = (roots: Iterable<unknown>) => {
  let declarations: ReturnType<typeof indexDeclarations> | undefined;
  return (def: unknown) => {
    if (!hasDeclarationMetadata(def) || !(isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p'))) {
      return undefined;
    }
    const choices = ngMocksUniverse.config.get('ngMocksGutsDependencies');
    if (choices) {
      choices.valueScope = true;
    }
    declarations ??= indexDeclarations(roots);
    return declarations.get(def);
  };
};

export const resolveValueDeclarations = (
  resolver: CoreDefStack<unknown, unknown>,
  roots: Iterable<unknown>,
  fallback?: typeof getExplicitMock,
) => {
  const lookup = createValueLookup(roots);
  return (def: unknown) => {
    const source = lookup(def);
    if (!source) {
      return fallback?.(def) ?? def;
    }
    if (source !== def || ngMocksUniverse.config.get('mockNgDefConstruction')?.has(def)) {
      return source;
    }

    const [selected, dependencies] = resolver.capture(() => withMockedDependencies(() => MockDeclaration(source)));
    resolver.set(def, selected, dependencies);
    return selected;
  };
};

export const withDeclarationResolver = <T>(root: unknown, resolve: () => T) =>
  withMockResolver(() => {
    const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
    resolver.resolveDeclaration ??= resolveValueDeclarations(resolver, [root], getExplicitMock);
    return resolve();
  });
