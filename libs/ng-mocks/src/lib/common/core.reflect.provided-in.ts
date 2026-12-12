import * as angularCore from '@angular/core';

import { AnyType } from './core.types';

interface InjectableDefinition {
  providedIn?: AnyType<any> | string;
  factory: () => unknown;
}

const readDefinition = (
  angularCore as unknown as { ɵgetInjectableDef?: (token: unknown) => InjectableDefinition | null }
).ɵgetInjectableDef;

export const getInjectableDefinition = (declaration: any): InjectableDefinition | null | undefined => {
  if (!declaration || (typeof declaration !== 'object' && typeof declaration !== 'function')) {
    return undefined;
  }

  // Let Angular decide which injectable fields and inherited definitions it accepts.
  // istanbul ignore if -- the legacy suites cover Angular without the definition reader.
  if (!readDefinition) {
    const providedIn = declaration.ɵprov?.providedIn;
    return providedIn === undefined || providedIn === null ? declaration.ngInjectableDef : declaration.ɵprov;
  }
  return readDefinition(declaration);
};

export default (declaration: unknown): undefined | AnyType<any> | string =>
  getInjectableDefinition(declaration)?.providedIn;
