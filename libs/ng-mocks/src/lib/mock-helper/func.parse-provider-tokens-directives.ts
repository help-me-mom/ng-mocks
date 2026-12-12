import { Directive } from '@angular/core';

import { getSourceOfMock } from '../common/func.get-source-of-mock';
import funcGetType from '../common/func.get-type';
import collectDeclarations from '../resolve/collect-declarations';

export default (token: unknown): Directive | undefined => {
  try {
    // Reading metadata must not instantiate unrelated providers on the same node.
    const provider = funcGetType(token);

    if (typeof provider !== 'function') {
      return undefined;
    }
    const declaration = collectDeclarations(getSourceOfMock(provider));
    const meta = declaration.Component || declaration.Directive;

    return meta && declaration.hostDirectives ? { ...meta, hostDirectives: declaration.hostDirectives } : meta;
  } catch {
    return undefined;
  }
};
