import { Directive } from '@angular/core';

import { AnyType } from '../common/core.types';
import { getCallerHosts } from '../common/ng-mocks-override-queue';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';

import collectDeclarations, { resolveHostParents } from './collect-declarations';

const resolveHostDirectives = (type: AnyType<unknown>, caller = false): Directive['hostDirectives'] => {
  const declaration = collectDeclarations(type);
  const override = resolveTemplateOverride(type, !!declaration.Component);
  if (override === undefined) {
    return declaration.hostDirectives;
  }

  // Angular prepends the current hosts of each base class when it recompiles the owner.
  const local =
    caller && override
      ? getCallerHosts(type, declaration.Component || declaration.Directive, override)
      : override?.hostDirectives;
  const current = [...(local ?? [])];
  for (const parent of resolveHostParents(type, caller, declaration)) {
    current.unshift(...parent.hosts);
  }
  return current;
};

export default resolveHostDirectives;
