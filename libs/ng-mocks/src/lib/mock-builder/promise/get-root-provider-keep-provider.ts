import collectDeclarations from '../../resolve/collect-declarations';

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
  return { provide: parameter, useFactory: () => factory() };
};
