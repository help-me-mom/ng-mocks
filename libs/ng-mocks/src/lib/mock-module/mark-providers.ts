import { flatten } from '../common/core.helpers';
import funcGetType from '../common/func.get-type';
import ngMocksUniverse from '../common/ng-mocks-universe';
import markExported from '../mock/mark-exported';

// Angular can construct a class that uses inject() without @Injectable.
export const markServiceProvider = (provider: unknown, token: unknown): void => {
  if (
    typeof provider === 'function' ||
    (provider && typeof provider === 'object' && !('useValue' in provider) && !('useExisting' in provider))
  ) {
    ngMocksUniverse.config.get('ngMocksModuleServices')?.add(token);
  }
};

export default (providers?: any[]): void => {
  for (const provider of flatten(providers ?? [])) {
    const instance = funcGetType(provider);
    markExported(instance);
    ngMocksUniverse.config.get('ngMocksNodeProviders')?.delete(instance);
    if (ngMocksUniverse.flags.has('skipMock')) {
      markServiceProvider(provider, instance);
    }
  }
};
