import { Directive } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import { AnyType } from '../common/core.types';

import collectDeclarations from './collect-declarations';

interface OverrideResolver {
  overrides?: Map<unknown, unknown>;
  resolve(type: AnyType<unknown>): Directive | null;
}

export default (type: AnyType<unknown>): Directive['hostDirectives'] => {
  const declaration = collectDeclarations(type);
  const hosts = declaration.hostDirectives;
  // TestBed queues overrides before the wrapper is created. Its resolver applies
  // set, add and remove without compiling the component or changing the cached declaration.
  const testBed = getTestBed() as unknown as {
    _compiler?: { resolvers?: Record<'component' | 'directive', OverrideResolver> };
  };
  const resolver = testBed._compiler?.resolvers?.[declaration.Component ? 'component' : 'directive'];
  if (!resolver?.overrides?.has(type)) {
    return hosts;
  }

  // An override replaces only the local metadata. Angular prepends inherited hosts.
  const local = (declaration.Component || declaration.Directive).hostDirectives;
  const inherited = (hosts?.length ?? 0) - (local?.length ?? 0);
  const current = resolver.resolve(type)?.hostDirectives ?? [];

  return inherited ? [...hosts!.slice(0, inherited), ...current] : current;
};
