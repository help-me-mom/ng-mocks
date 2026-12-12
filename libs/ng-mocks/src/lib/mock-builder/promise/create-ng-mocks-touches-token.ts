import { ValueProvider } from '@angular/core';

import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { NG_MOCKS_TOUCHES } from '../../common/core.tokens';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { BuilderData } from './types';

export default (
  sources: Set<unknown>,
  { keepDef, excludeDef }: Pick<BuilderData, 'keepDef' | 'excludeDef'>,
): ValueProvider => {
  const touches = new Set();
  for (const source of sources) {
    const value = ngMocksUniverse.getBuildDeclaration(source);
    touches.add(source);
    if (value !== undefined) {
      touches.add(value);
    }
  }

  // Angular can supply these roots without a generated provider. Preserve the builder's decision
  // for both TestBed overrides and runtime injection after the builder restores its state.
  for (const definitions of [keepDef, excludeDef]) {
    for (const def of definitions) {
      if (!touches.has(def) && coreReflectProvidedIn(def) === 'root') {
        touches.add(def);
      }
    }
  }

  return {
    provide: NG_MOCKS_TOUCHES,
    useValue: touches,
  };
};
