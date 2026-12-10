import * as angularCore from '@angular/core';

import { AnyType } from './core.types';

interface InjectableDefinition {
  providedIn?: AnyType<any> | string;
  factory: () => unknown;
}

const readDefinition = (
  angularCore as unknown as { ɵgetInjectableDef: (token: unknown) => InjectableDefinition | null }
).ɵgetInjectableDef;
const legacyRootLookup = Number(angularCore.VERSION.major) < 14;

export const getInjectableDefinition = (declaration: any): InjectableDefinition | null | undefined => {
  if (!declaration || (typeof declaration !== 'object' && typeof declaration !== 'function')) {
    return undefined;
  }

  // Angular 14+ checks for an own definition. Its accepted legacy field names vary by version.
  // istanbul ignore if -- the Angular 5–13 suites exercise their original metadata lookup.
  if (legacyRootLookup) {
    const providedIn = declaration.ɵprov?.providedIn;
    return providedIn === undefined || providedIn === null ? declaration.ngInjectableDef : declaration.ɵprov;
  }
  return readDefinition(declaration);
};

export default (declaration: unknown): undefined | AnyType<any> | string =>
  getInjectableDefinition(declaration)?.providedIn;
