import * as angularCore from '@angular/core';

import { AnyType } from './core.types';

interface InjectableDefinition {
  providedIn?: AnyType<any> | string;
  factory: () => unknown;
}

interface AngularCore {
  ɵgetInjectableDef?: (token: unknown) => InjectableDefinition | null;
}

// A native reader can reject a legacy or inherited definition. Preserve its result.
export const getDefinitionReader = (core: AngularCore) =>
  core.ɵgetInjectableDef ??
  ((declaration: any): InjectableDefinition | undefined => {
    const providedIn = declaration.ɵprov?.providedIn;
    return providedIn === undefined || providedIn === null ? declaration.ngInjectableDef : declaration.ɵprov;
  });

const readDefinition = getDefinitionReader(angularCore as unknown as AngularCore);

export const getInjectableDefinition = (declaration: unknown): InjectableDefinition | null | undefined => {
  if (!declaration || (typeof declaration !== 'object' && typeof declaration !== 'function')) {
    return undefined;
  }

  return readDefinition(declaration);
};

export default (declaration: unknown): undefined | AnyType<any> | string =>
  getInjectableDefinition(declaration)?.providedIn;
