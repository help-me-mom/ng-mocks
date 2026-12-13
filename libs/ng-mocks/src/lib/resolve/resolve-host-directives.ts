import { Directive } from '@angular/core';

import { AnyType } from '../common/core.types';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';

import collectDeclarations from './collect-declarations';

export default (type: AnyType<unknown>): Directive['hostDirectives'] => {
  const declaration = collectDeclarations(type);
  const hosts = declaration.hostDirectives;
  const override = resolveTemplateOverride(type, !!declaration.Component);
  if (override === undefined) {
    return hosts;
  }

  // An override replaces only the local metadata. Angular prepends inherited hosts.
  const local = (declaration.Component || declaration.Directive).hostDirectives;
  const inherited = (hosts?.length ?? 0) - (local?.length ?? 0);
  const current = override?.hostDirectives ?? [];

  return inherited ? [...hosts!.slice(0, inherited), ...current] : current;
};
