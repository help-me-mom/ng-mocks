import CoreDefStack from '../common/core.def-stack';
import coreDefineProperty from '../common/core.define-property';
import { extractDependency } from '../common/core.helpers';
import { NG_MOCKS_INTERCEPTORS } from '../common/core.tokens';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { readMockOf } from '../common/func.get-source-of-mock';
import funcGetType from '../common/func.get-type';
import { isNgInjectionToken } from '../common/func.is-ng-injection-token';
import { originalProvider } from '../common/func.resolve-provider';
import ngMocksUniverse from '../common/ng-mocks-universe';

import helperMockService from './helper.mock-service';
import { trackValue } from './helper.replace-with-mocks';
import mockProvider from './mock-provider';

const anyDiffers = (a: any, b: any, ...keys: string[]): boolean => {
  for (const key of keys) {
    if (a[key] !== b[key]) {
      return true;
    }
  }

  return false;
};

const createFromResolution = (
  provider: any,
  provide: any,
  resolutions: CoreDefStack<any, any>,
  change: () => void,
  shared: Map<object, object>,
) => {
  const configured = ngMocksUniverse.builtProviders.get(provide);
  // MockBuilder revisits generated providers. An explicit useClass recipe can have the same fields.
  const bare = provider === provide || provider.__ngMocksBare;
  const defaultMock = bare && configured === ngMocksUniverse.cacheProviders.get(provide);
  const mockDef = configured && configured !== provide && !defaultMock ? configured : resolutions.get(provide);
  // A self useClass can reuse the selected mock. Retaining the real declaration
  // alone must never turn a separate provider recipe into a real constructor.
  if (
    !bare &&
    typeof mockDef === 'function' &&
    (mockDef === provide || provider.deps || funcExtractForwardRef(provider.useClass) !== provide)
  ) {
    return createMockProvider(provider, provide, change, shared);
  }
  if (mockDef !== provide) {
    change();
  }

  if (typeof mockDef !== 'function') {
    return mockDef;
  }
  const result = { provide, useClass: mockDef };
  if (bare) {
    coreDefineProperty(result, '__ngMocksBare', true);
  }

  return result;
};

const isSuitableProvider = (provider: any, provide: any): boolean =>
  isNgInjectionToken(provide) &&
  ngMocksUniverse.isExcludedDef(NG_MOCKS_INTERCEPTORS) &&
  provide.toString() === 'InjectionToken HTTP_INTERCEPTORS' &&
  provide !== provider;

const excludeInterceptors = (provider: any, provide: any): boolean => {
  if (isSuitableProvider(provider, provide)) {
    if (provider.useFactory || 'useValue' in provider) {
      return true;
    }
    const interceptor = funcExtractForwardRef(provider.useExisting || provider.useClass);
    if (provider.useExisting && ngMocksUniverse.config.get('ngMocksRequestedProviders')?.has(interceptor)) {
      return false;
    }
    return !ngMocksUniverse.builtProviders.get(interceptor) && !ngMocksUniverse.isProvidedDef(interceptor);
  }

  return false;
};

const parseProvider = (
  provider: any,
  callback: any,
): {
  change: () => void;
  multi: boolean;
  provide: any;
} => {
  const provide = funcGetType(provider);
  const multi = provider !== provide && !!provider.multi;

  return {
    change: () => {
      if (callback) {
        callback();
      }
    },
    multi,
    provide,
  };
};

// if the provider is a value, we need to go through the value and to replace all mock instances.
const replaceWithMocks = (provider: any, provide: any, mockDef: any, shared: Map<object, object>) => {
  if (provide !== provider && mockDef && typeof mockDef === 'object' && 'useValue' in mockDef) {
    // The recipe can point at a different value without mutating its previous object.
    trackValue(originalProvider(mockDef), ['provide', 'multi', 'useValue']);
    const original = mockDef.useValue;
    const useValue = helperMockService.replaceWithMocks(original, shared);
    if (!Object.is(useValue, original)) {
      // Copy only the value recipe. Other enumerable properties can be getters.
      const recipe = mockDef.multi ? { provide, useValue, multi: true } : { provide, useValue };
      trackValue(recipe);
      return recipe;
    }
  }

  return mockDef;
};

const createPredefinedMockProvider = (provider: any, provide: any): any => {
  // Then we check decisions whether we should keep or replace a provider.
  if (ngMocksUniverse.builtProviders.has(provide)) {
    const mockDef = ngMocksUniverse.builtProviders.get(provide);
    if (mockDef === provide) {
      return provider;
    }

    return mockDef;
  }

  return undefined;
};

const createMockProvider = (provider: any, provide: any, change: () => void, shared: Map<object, object>) => {
  let mockDef = createPredefinedMockProvider(provider, provide);
  const resolution = ngMocksUniverse.getResolution(provide);
  const skipMock = ngMocksUniverse.flags.has('skipMock');

  if (!mockDef && (resolution === 'keep' || (skipMock && resolution !== 'mock'))) {
    if (skipMock) {
      ngMocksUniverse.config.get('ngMocksDepsSkip')?.add(provide);
    }
    mockDef = provider;
  }
  if (!mockDef) {
    mockDef = mockProvider(provider);
  }

  mockDef = replaceWithMocks(provider, provide, mockDef, shared);
  if (!areEqualDefs(mockDef, provider, provide)) {
    change();
  }
  // Touching only when we really provide a value.
  if (mockDef) {
    ngMocksUniverse.touches.add(provide);
  }

  return mockDef;
};

const areEqualDefs = (mockDef: any, provider: any, provide: any): boolean => {
  let providerDiffers = false;
  let defDiffers = !mockDef;
  if (provider && mockDef && !defDiffers) {
    defDiffers = anyDiffers(provider, mockDef, 'provide', 'useValue', 'useClass', 'useExisting', 'useFactory', 'deps');
  }
  if (provider === provide && mockDef !== provider) {
    providerDiffers = true;
  } else if (provider !== provide && defDiffers) {
    providerDiffers = true;
  }

  return !providerDiffers;
};

const isPreconfiguredDependency = (provider: any, provide: any): boolean => {
  //  we should not touch excluded providers.
  if (ngMocksUniverse.builtProviders.get(provide) === null || ngMocksUniverse.isExcludedDef(provide)) {
    return true;
  }

  if (provide !== provider && provider.deps) {
    extractDependency(provider.deps, ngMocksUniverse.config.get('ngMocksDeps'));
  }

  return excludeInterceptors(provider, provide);
};

const isPreconfiguredUseExisting = (provider: any, provide: any): boolean => {
  //  we should not touch non-useExisting providers.
  if (!provider || typeof provider !== 'object' || !provider.useExisting) {
    return false;
  }
  if (readMockOf(provider.useExisting)) {
    return true;
  }

  // skipping explicit declarations (not internally processed)
  if (ngMocksUniverse.getResolution(provide) && !ngMocksUniverse.config.get(provide)?.__internal) {
    return false;
  }

  const target = funcExtractForwardRef(provider.useExisting);
  ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(target);
  const resolution = ngMocksUniverse.getResolution(target);

  return resolution === 'keep' || (ngMocksUniverse.flags.has('skipMock') && resolution !== 'mock');
};

// Providers on one declaration share remapped values. Other modules can select different declarations.
export const createResolveProvider = (resolutions: CoreDefStack<any, any>, change?: () => void, ngModule?: object) => {
  const shared = resolutions.providerValues.get(ngModule) ?? new Map<object, object>();
  if (ngModule) {
    resolutions.providerValues.set(ngModule, shared);
  }
  return (input: unknown) => helperMockService.resolveProvider(input, resolutions, change, shared);
};

export default (
  input: unknown,
  resolutions: CoreDefStack<any, any>,
  changed?: () => void,
  shared = new Map<object, object>(),
) => {
  const provider = funcExtractForwardRef(input);
  const { provide, multi, change } = parseProvider(provider, changed);
  if (isPreconfiguredDependency(provider, provide)) {
    return change();
  }
  if (isPreconfiguredUseExisting(provider, provide)) {
    ngMocksUniverse.touches.add(provide);

    return provider;
  }
  // A bare class follows its declaration. Preserve explicit provider recipes when kept.
  const resolution = ngMocksUniverse.getResolution(provide);
  const keepRecipe =
    provider !== provide && (resolution === 'keep' || (!resolution && ngMocksUniverse.flags.has('skipMock')));
  const mockDef =
    resolutions.has(provide) && !keepRecipe
      ? createFromResolution(provider, provide, resolutions, change, shared)
      : createMockProvider(provider, provide, change, shared);

  // Angular keys multi instances by recipe and invokes a factory on that same object.
  // Record the result here so discovery never needs to invoke a wrapper's forward reference.
  const moduleProviders = ngMocksUniverse.config.get('ngMocksModuleProviders');
  if (moduleProviders && multi && mockDef === provider) {
    moduleProviders.add(provider);
  }
  return multi && mockDef && typeof mockDef === 'object' && !mockDef.multi ? { ...mockDef, multi } : mockDef;
};
