import { NG_MOCKS } from '../common/core.tokens';
import { Type } from '../common/core.types';
import { getRegisteredDeclaration, getSelectedDeclaration } from '../common/func.get-registered-declaration';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import { getDeclarationCache } from '../common/ng-mocks-declaration-cache';
import { getModuleResolutions, getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import { registered } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import funcGetLastFixture from '../mock-helper/func.get-last-fixture';

import { Choices, reuseGutsSelection } from './check-guts-cache';

const returnCachedMock = (declaration: Type<unknown>) => {
  const cached = getDeclarationCache(declaration).get(declaration);
  const choices: Choices | undefined = ngMocksUniverse.config.get('ngMocksGutsDependencies');
  // A global policy change clears the scope. Resolve the first request with the new policy.
  if (
    !choices?.useFixture ||
    !registered.scope ||
    (!cached && registered.scope !== getModuleResolutionStore().scoped.get(ngMocksUniverse.cacheDeclarations))
  ) {
    return cached;
  }
  try {
    const fixture = funcGetLastFixture();
    const mocks = fixture?.debugElement.injector.get(NG_MOCKS, null);
    const result = mocks
      ? getSelectedDeclaration(declaration, mocks)
      : fixture && getRegisteredDeclaration(declaration);
    if (result && isMockNgDef(result)) {
      if (result !== cached) {
        choices.fromFixture = true;
      }
      return result;
    }
  } catch {
    // nothing to do.
  }

  return cached;
};

// Standalone components and modules both carry the dependencies selected for their imports.
export const reuseImports = (source: Type<unknown>, mock: Type<unknown>) => {
  const resolutions = getModuleResolutions(ngMocksUniverse.cacheDeclarations, source, mock);
  if (resolutions) {
    ngMocksUniverse.config.get('mockNgDefResolver').merge(resolutions);
  }
  return mock;
};

export const reuseExplicitMock = (mock: Type<unknown>) =>
  reuseGutsSelection(mock, reuseImports(getSourceOfMock(mock), mock));

export default returnCachedMock;
