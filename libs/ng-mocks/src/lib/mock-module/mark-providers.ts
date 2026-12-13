import { flatten } from '../common/core.helpers';
import funcGetType from '../common/func.get-type';
import ngMocksUniverse from '../common/ng-mocks-universe';
import markExported from '../mock/mark-exported';

export default (providers?: any[]): void => {
  for (const provider of flatten(providers ?? [])) {
    const instance = funcGetType(provider);
    markExported(instance);
    ngMocksUniverse.config.get('ngMocksNodeProviders')?.delete(instance);
    // Bare classes and constructor recipes can use inject() without @Injectable.
    if (
      ngMocksUniverse.flags.has('skipMock') &&
      (typeof provider === 'function' ||
        (typeof provider === 'object' && !('useValue' in provider) && !('useExisting' in provider)))
    ) {
      ngMocksUniverse.config.get('ngMocksModuleServices')?.add(instance);
    }
  }
};
