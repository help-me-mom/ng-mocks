import { ClassProvider, ExistingProvider, FactoryProvider, ValueProvider } from '@angular/core';

import collectDeclarations from '../../resolve/collect-declarations';

// Angular still constructs the original class behind a native root factory.
export const nativeRootProviders = new WeakMap<object, unknown>();

interface InjectableDefinition {
  factory?: () => unknown;
  providedIn?: unknown;
  token?: unknown;
}

export default (parameter: unknown) => {
  if (typeof parameter !== 'function') {
    return undefined;
  }

  const declarations = collectDeclarations(parameter);
  const injectable = declarations.Injectable ?? declarations.Service;
  const useFactory = injectable?.useFactory ?? injectable?.factory;
  if (useFactory) {
    return {
      ...(injectable.deps === undefined ? {} : { deps: injectable.deps }),
      provide: parameter,
      useFactory,
    };
  }

  if (injectable?.useClass) {
    return {
      ...(injectable.deps === undefined ? {} : { deps: injectable.deps }),
      provide: parameter,
      useClass: injectable.useClass,
    };
  }

  if (injectable && 'useValue' in injectable) {
    return {
      provide: parameter,
      useValue: injectable.useValue,
    };
  }

  if (injectable?.useExisting) {
    return {
      provide: parameter,
      useExisting: injectable.useExisting,
    };
  }

  // JIT annotations omit recipe options, but Angular's own root factory retains them.
  const native = parameter as typeof parameter & {
    ɵfac?: InjectableDefinition['factory'];
    ɵprov?: InjectableDefinition;
    ngInjectableDef?: InjectableDefinition;
  };
  const definition = Object.prototype.hasOwnProperty.call(parameter, 'ɵprov')
    ? native.ɵprov
    : Object.prototype.hasOwnProperty.call(parameter, 'ngInjectableDef')
      ? native.ngInjectableDef
      : undefined;
  if (
    definition?.providedIn !== 'root' ||
    typeof definition.factory !== 'function' ||
    (definition.token !== undefined && definition.token !== parameter)
  ) {
    return undefined;
  }

  // Legacy static inheritance can copy a token-less definition onto the child.
  const parent: { constructor: { ngInjectableDef?: InjectableDefinition } } | null = Object.getPrototypeOf(
    parameter.prototype,
  );
  if (definition.token === undefined && definition === parent?.constructor.ngInjectableDef) {
    return undefined;
  }

  const factory = definition.factory;
  const provider: FactoryProvider & Partial<ClassProvider & ExistingProvider & ValueProvider> = {
    provide: parameter,
    useFactory: () => factory(),
  };
  const classFactory = native.ɵfac;
  if (!classFactory || classFactory === factory) {
    nativeRootProviders.set(provider, parameter);
  }
  return provider;
};
