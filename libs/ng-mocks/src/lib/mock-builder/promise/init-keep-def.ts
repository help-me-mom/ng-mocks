import { AnyDeclaration } from '../../common/core.types';
import { funcExtractDeps } from '../../common/func.extract-deps';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import checkIsClass from '../../mock-service/check.is-class';
import { ConfigDefaults } from '../config';

import { withActiveDeclaration } from './with-active-declaration';

const collectShallow = (def: unknown, dependencies: Set<AnyDeclaration<unknown>>) => {
  funcExtractDeps(def, dependencies, false, undefined, undefined, { resolveDeclaration: withActiveDeclaration });
};

// Local keeps are known before discovery. Global keeps only apply to declarations in this graph.
export const collectGlobalShallow = (
  visited: Set<AnyDeclaration<unknown>>,
  config: Map<unknown, unknown>,
  defaults: ConfigDefaults,
) => {
  for (const def of defaults.keys()) {
    if (
      !config.has(def) &&
      visited.has(def) &&
      ngMocksUniverse.getResolution(def) === 'keep' &&
      defaults.get(def)!.shallow
    ) {
      collectShallow(def, ngMocksUniverse.touches);
    }
  }
};

export default (keepDef: Set<any>, configDef: Map<any, any>, defaults: ConfigDefaults): Set<any> => {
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
    if (config.shallow ?? defaults.get(def)?.shallow) {
      collectShallow(def, dependencies);
    }
  }

  return dependencies;
};
