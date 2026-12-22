import { FactoryProvider } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

interface LegacyToken {
  identifier?: { reference: unknown };
  value?: string;
}

interface LegacyProvider {
  token: LegacyToken;
  multi?: boolean;
  useClass?: object;
  useFactory?: object;
  useExisting?: LegacyToken;
}

interface MetadataResolver {
  getNgModuleMetadata(type: unknown): {
    type: object;
    transitiveModule: {
      providers: Array<{ provider: LegacyProvider }>;
      addProvider(provider: LegacyProvider, owner: object): void;
    };
  };
  getProviderMetadata(provider: {
    token: unknown;
    useFactory: FactoryProvider['useFactory'];
    dependencies: FactoryProvider['deps'];
  }): LegacyProvider;
}

// View Engine resolves forward references when it compiles the testing module.
// Read the cached recipes after overrides so each reference runs only once.
/* istanbul ignore next: View Engine compatibility suites */
export default (
  type: unknown,
  omitted: ReadonlySet<unknown>,
  createFallback: (token: unknown) => FactoryProvider,
): void => {
  const bed = getTestBed() as unknown as { _compiler?: { _compiler?: { _metadataResolver?: MetadataResolver } } };
  const resolver = bed._compiler?._compiler?._metadataResolver;
  if (!resolver || omitted.size === 0) {
    return;
  }
  const { type: owner, transitiveModule } = resolver.getNgModuleMetadata(type);
  const { providers } = transitiveModule;
  const supplied = new Set<unknown>();
  const targets = new Set<unknown>();
  // Only the last single provider wins. Each multi recipe contributes its own dependencies.
  for (let index = providers.length - 1; index >= 0; index -= 1) {
    const { token, multi, useClass, useFactory, useExisting } = providers[index].provider;
    const provide = token.identifier?.reference ?? token.value;
    if (!multi && supplied.has(provide)) {
      continue;
    }
    supplied.add(provide);
    if (useExisting && !useClass && !useFactory) {
      targets.add(useExisting.identifier?.reference ?? useExisting.value);
    }
  }
  for (const token of targets) {
    if (omitted.has(token) && !supplied.has(token)) {
      const { useFactory, deps } = createFallback(token);
      transitiveModule.addProvider(resolver.getProviderMetadata({ token, useFactory, dependencies: deps }), owner);
    }
  }
};
