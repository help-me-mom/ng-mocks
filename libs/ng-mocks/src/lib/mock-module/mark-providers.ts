import { flatten } from '../common/core.helpers';
import funcGetType from '../common/func.get-type';
import ngMocksUniverse from '../common/ng-mocks-universe';
import markExported from '../mock/mark-exported';

export default (providers?: any[]): void => {
  for (const provider of flatten(providers ?? [])) {
    const instance = funcGetType(provider);
    markExported(instance);
    ngMocksUniverse.config.get('ngMocksNodeProviders')?.delete(instance);
    if (ngMocksUniverse.flags.has('skipMock') && (provider.useClass || provider.useFactory)) {
      // The injector constructs a kept recipe under its public token.
      ngMocksUniverse.config.get('ngMocksModuleServices')?.add(instance);
    }
  }
};
