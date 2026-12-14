import { flatten } from '../common/core.helpers';
import funcGetType from '../common/func.get-type';
import { getProviderSource, providerKeys } from '../common/func.resolve-provider';
import ngMocksUniverse from '../common/ng-mocks-universe';
import markExported from '../mock/mark-exported';
import { trackValue } from '../mock-service/helper.replace-with-mocks';

export const touchProvider = (provider: object) => {
  // A caller can edit a resolved copy returned by build() without changing the supplied recipe.
  if (getProviderSource(provider)) {
    // Existing fields are enumerable delegates. Watch for hidden fields added after the build.
    trackValue(
      provider,
      providerKeys.filter(key => !(key in provider)),
    );
  }
  const token = funcGetType(provider);
  ngMocksUniverse.touches.add(token);
  return token;
};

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
    // Only registrations in the module injector can share a multi instance with TestBed.
    if (typeof provider === 'object' && 'multi' in provider) {
      ngMocksUniverse.config.get('ngMocksModuleProviders')?.add(provider);
    }
    if (ngMocksUniverse.flags.has('skipMock')) {
      markServiceProvider(provider, instance);
    }
  }
};
