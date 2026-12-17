import { isNgDef } from '../../common/func.is-ng-def';
import { applyProviderPartial } from '../../common/ng-mocks-injected-declarations';
import ngMocksUniverse, { getDeclarationConfig } from '../../common/ng-mocks-universe';
import checkIsClass from '../../mock-service/check.is-class';
import helperUseFactory from '../../mock-service/helper.use-factory';
import mockProvider from '../../mock-service/mock-provider';
import { IMockBuilderConfigMock } from '../types';

export default (def: any, defValue: Map<any, any>): void => {
  if (isNgDef(def) && !isNgDef(def, 'i')) {
    return;
  }
  if (!defValue.has(def)) {
    ngMocksUniverse.builtProviders.set(def, mockProvider(def, true));

    return;
  }

  const instance = defValue.get(def);
  const config: IMockBuilderConfigMock = getDeclarationConfig(def);
  const extend = checkIsClass(def) && !config.precise;
  ngMocksUniverse.builtProviders.set(
    def,
    helperUseFactory(def, undefined, existing => (extend ? applyProviderPartial(def, existing, instance) : instance)),
  );
};
