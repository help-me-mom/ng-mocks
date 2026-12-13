import { Directive } from '@angular/core';

import { AnyType } from '../common/core.types';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';

import collectDeclarations, { resolveHostParents } from './collect-declarations';

const resolveHostDirectives = (type: AnyType<unknown>): Directive['hostDirectives'] => {
  const declaration = collectDeclarations(type);
  const override = resolveTemplateOverride(type, !!declaration.Component);
  if (override === undefined) {
    return declaration.hostDirectives;
  }

  // Angular prepends the current hosts of each base class when it recompiles the owner.
  const current = [...(override?.hostDirectives ?? [])];
  for (const parent of resolveHostParents(type, declaration)) {
    current.unshift(...parent.hosts);
  }
  return current;
};

export default resolveHostDirectives;
