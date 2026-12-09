import { NG_MOCKS } from '../common/core.tokens';
import { isMockNgDef } from '../common/func.is-mock-ng-def';
import ngMocksUniverse, { fixtureModuleResolutions, generatedModuleResolutions } from '../common/ng-mocks-universe';
import funcGetLastFixture from '../mock-helper/func.get-last-fixture';

export default (declaration: any) => {
  let result: any;
  let moduleResolutions: typeof ngMocksUniverse.cacheModuleResolutions | undefined;

  try {
    const mocks = funcGetLastFixture()?.debugElement.injector.get(NG_MOCKS, null);
    if (mocks) {
      result = mocks.get(declaration);
      moduleResolutions = fixtureModuleResolutions.get(mocks);
    }
  } catch {
    // nothing to do.
  }

  if (!result || !isMockNgDef(result)) {
    result = ngMocksUniverse.cacheDeclarations.get(declaration);
    moduleResolutions = ngMocksUniverse.cacheModuleResolutions;
  }

  const cached = moduleResolutions?.get(declaration);
  const generated = generatedModuleResolutions.get(result);
  if (cached && cached.module === result) {
    ngMocksUniverse.config.get('mockNgDefResolver')?.merge(cached.resolutions);
  } else if (generated && generated.source === declaration) {
    ngMocksUniverse.config.get('mockNgDefResolver')?.merge(generated.resolutions);
  }

  return result;
};
