import { TestBed } from '@angular/core/testing';

import { isNgDef } from './func.is-ng-def';
import { rememberDeclarationFactory } from './ng-mocks-declaration-factories';

export default (def: any, override: any): void => {
  if (isNgDef(def, 'c')) {
    rememberDeclarationFactory(def);
    TestBed.overrideComponent(def, override);
  } else if (isNgDef(def, 'd')) {
    rememberDeclarationFactory(def);
    TestBed.overrideDirective(def, override);
  } else {
    TestBed.overrideModule(def, override);
  }
};
