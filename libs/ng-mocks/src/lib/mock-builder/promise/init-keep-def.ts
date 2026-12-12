import { funcExtractDeps } from '../../common/func.extract-deps';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import checkIsClass from '../../mock-service/check.is-class';

export default (keepDef: Set<any>, configDef: Map<any, any>): Set<any> => {
  const dependencies = new Set<any>();
  const builtDeclarations = ngMocksUniverse.builtDeclarations;
  const builtProviders = ngMocksUniverse.builtProviders;
  const resolutions = ngMocksUniverse.config.get('ngMocksDepsResolution');
  // eslint-disable-next-line unicorn/no-useless-spread -- A user config's shallow getter can change kept definitions.
  for (const def of [...keepDef]) {
    builtDeclarations.set(def, def);
    // Functional router callbacks are definitions, but they are not class
    // providers. Keeping one must not make Angular construct it through DI.
    if (typeof def !== 'function' || isNgDef(def, 'i') || checkIsClass(def)) {
      builtProviders.set(def, def);
    }
    resolutions.set(def, 'keep');

    const config = configDef.get(def);
    const defaults = ngMocksUniverse.getConfigMock().get(def);
    if (config.shallow ?? (defaults && 'shallow' in defaults && defaults.shallow)) {
      funcExtractDeps(def, dependencies);
    }
  }

  return dependencies;
};
