import type { Injector } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreReflectParametersResolve from './core.reflect.parameters-resolve';
import { AnyDeclaration, AnyType, Type } from './core.types';
import { isForwardReference, resolveForwardRef } from './func.extract-forward-ref';
import funcGetName from './func.get-name';
import ngMocksUniverse from './ng-mocks-universe';

export const noop = () => undefined;

export const isReference = (value: unknown): value is object =>
  !!value && (typeof value === 'object' || typeof value === 'function');

// Inspect data fields without invoking an application getter.
export const readField = (target: object, key: keyof any): unknown =>
  Object.getOwnPropertyDescriptor(target, key)?.value;

// Read the input node without calling an application function or reading
// a required input before Angular has supplied its value.
export const getInputSignalNode = (value: unknown) => {
  if (typeof value === 'function') {
    for (const symbol of Object.getOwnPropertySymbols(value)) {
      const node = readField(value, symbol);
      if (
        node &&
        typeof node === 'object' &&
        typeof helperExtractPropertyDescriptor(node, 'applyValueToInputSignal')?.value === 'function' &&
        'transformFn' in node
      ) {
        return node as { transformFn?: (value: unknown) => unknown };
      }
    }
  }

  return undefined;
};

// Looking for a late token must not invoke application getters.
export const readProviderToken = (entry: unknown) =>
  entry && typeof entry === 'object' ? readField(entry, 'provide') : entry;

export const forwardedProvider = (entry: unknown) => {
  const token = readProviderToken(entry);
  return isForwardReference(token) ? token : undefined;
};

// Browser objects from another window have their own constructors.
// Check the prototype without reading getters on the object.
export const getNativePrototype = (source: object, tag: string): object | undefined => {
  for (let proto = Object.getPrototypeOf(source); proto; proto = Object.getPrototypeOf(proto)) {
    if (readField(proto, Symbol.toStringTag) === tag) {
      return proto;
    }
  }
  return undefined;
};

export const ownKeys = (value: object) => [
  ...Object.getOwnPropertyNames(value),
  ...Object.getOwnPropertySymbols(value),
];

export const getTestBedInjector = () => {
  const bed = getTestBed() as { _testModuleRef?: { injector: Injector }; _moduleRef?: { injector: Injector } };
  return (bed._testModuleRef ?? bed._moduleRef)?.injector;
};

export const getTestBedDeclarations = (): unknown[] => {
  const bed = getTestBed() as {
    _compiler?: { declarations: unknown[] };
    declarations?: unknown[];
    _declarations?: unknown[];
  };
  return bed._compiler?.declarations ?? bed.declarations ?? bed._declarations ?? [];
};

export const getTestBedImports = (): unknown[] => {
  const instance = getTestBed() as TestBed & { _imports?: unknown[]; _compiler?: { imports: unknown[] } };
  return instance._imports ?? instance._compiler?.imports ?? [];
};

export const getTestBedProviders = (testBed: TestBed = getTestBed()): unknown[] | undefined => {
  const instance = testBed as TestBed & { _providers?: unknown[]; _compiler?: { providers: unknown[] } };
  return instance._providers ?? (instance._compiler && instance._compiler.providers);
};

/**
 * It will be removed from public interface with the next release: A14
 * Use ngMocks.get(token) instead.
 *
 * @deprecated
 * @internal
 */
export const getTestBedInjection = <I>(token: AnyDeclaration<I>): I | undefined => {
  try {
    // istanbul ignore next
    return getInjection(token);
  } catch {
    return undefined;
  }
};

/**
 * It will be removed from public interface with the next release: A14
 *
 * @deprecated
 * @internal
 */
export const getInjection = <I>(token: AnyDeclaration<I>): I => {
  const testBed: any = getTestBed();

  // istanbul ignore next
  return testBed.inject ? testBed.inject(token) : (testBed as any).get(token);
};

// A recipe can have its own ɵproviders getter. Only unwrap environment provider lists.
export const isEnvironmentProviders = <T>(value: T | T[] | { ɵproviders: T[] }): value is { ɵproviders: T[] } =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !('provide' in value) &&
  'ɵproviders' in value;

export const flatten = <T>(values: T | T[] | { ɵproviders: T[] }, result: T[] = []): T[] => {
  const entries = isEnvironmentProviders(values) ? values.ɵproviders : values;
  if (Array.isArray(entries)) {
    for (let index = 0; index < entries.length; index += 1) {
      flatten(entries[index], result);
    }
  } else {
    result.push(values as T);
  }

  return result;
};

export const getDependencyFlag = (flag: unknown): string | undefined =>
  flag && typeof flag === 'object' ? helperExtractPropertyDescriptor(flag, 'ngMetadataName')?.value : undefined;

// Discovery and cache checks share each dependency slot for one build. Keep raw tokens for factory receivers.
export const getDependencyList = (deps: unknown[], references?: Map<unknown, unknown>): unknown[] => {
  if (!references) {
    return deps;
  }
  const previous = references.get(deps);
  if (Array.isArray(previous)) {
    return previous;
  }
  const copy: unknown[] = [];
  references.set(deps, copy);
  // A nested list can reach the resolver through this copy or through a forward reference.
  references.set(copy, copy);
  for (let index = 0; index < deps.length; index += 1) {
    const dep = deps[index];
    copy.push(Array.isArray(dep) ? getDependencyList(dep, references) : dep);
  }
  return copy;
};

type DependencyFilter = (token: unknown, flags: unknown[]) => boolean;

const extractDependencyArray = (
  deps: any[],
  set: Set<any>,
  references?: Map<unknown, unknown>,
  include?: DependencyFilter,
): void => {
  for (let index = 0; index < deps.length; index += 1) {
    const flag = deps[index];
    const name = getDependencyFlag(flag);
    if (name === 'Optional' || name === 'SkipSelf' || name === 'Self') {
      continue;
    }
    const token = resolveForwardRef(name === 'Inject' ? flag.token : flag, references);
    if (!include || include(token, deps)) {
      set.add(token);
    }
  }
};

// Accepts an array of dependencies from providers, skips injections flags,
// and adds the providers to the set.
export const extractDependency = (
  deps: any[],
  set?: Set<any>,
  references?: Map<unknown, unknown>,
  include?: DependencyFilter,
): void => {
  if (!set) {
    return;
  }

  const dependencies = getDependencyList(deps, references);
  for (let index = 0; index < dependencies.length; index += 1) {
    const dep = resolveForwardRef(dependencies[index], references);
    if (!Array.isArray(dep)) {
      set.add(dep);
      continue;
    }
    extractDependencyArray(getDependencyList(dep, references), set, references, include);
  }
};

export const extendClassicClass = <I>(base: AnyType<I>): Type<I> => {
  const index = ngMocksUniverse.index();
  const construct = typeof Reflect !== 'undefined' && typeof Reflect.construct === 'function' && Reflect.construct;

  class MockMiddleware extends (base as any) {
    public constructor(...args: any[]) {
      // The ES5 bundle must construct native Angular classes instead of calling apply.
      if (construct) {
        return construct(base, args, new.target);
      }
      super(...args);
    }
  }

  let child: any = MockMiddleware;
  if (construct && typeof Proxy === 'function') {
    // ES5 lowers new.target to this.constructor, which a derived prototype can override.
    child = new Proxy(MockMiddleware, {
      construct: (_target, args, newTarget) => construct(base, args, newTarget),
    });
    coreDefineProperty(child.prototype, 'constructor', child);
    // Angular 5 reads toString, but Node 8 cannot stringify a callable Proxy.
    if (MockMiddleware.toString === Function.prototype.toString) {
      coreDefineProperty(child, 'toString', MockMiddleware.toString.bind(MockMiddleware));
    }
  }

  // A16: adding unique property.
  coreDefineProperty(child.prototype, `__ngMocks_index_${index}`, undefined, false);

  return child;
};

export const extendClass = <I>(base: AnyType<I>): Type<I> => {
  const child: Type<I> = extendClassicClass(base);
  coreDefineProperty(child, 'name', `MockMiddleware${funcGetName(base)}`, true);
  // Cloned declarations are decorated again. Shadow inherited Ivy defs first so
  // Angular does not read the original declaration metadata from the subclass.
  for (const prop of ['ɵcmp', 'ɵdir', 'ɵfac', 'ɵinj', 'ɵmod', 'ɵpipe']) {
    if (prop in child && !Object.prototype.hasOwnProperty.call(child, prop)) {
      coreDefineProperty(child, prop, undefined);
    }
  }

  const parameters = coreReflectParametersResolve(base);
  if (parameters.length > 0) {
    coreDefineProperty(child, 'parameters', [...parameters]);
  }

  return child;
};
