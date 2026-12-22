import { getTestBed } from '@angular/core/testing';

import {
  getTestBedDeclarations,
  getTestBedImports,
} from './core.helpers';

/**
 * Older TestBed versions keep declarations on the instance before
 * the compiler is available. The root suite always has an Ivy compiler.
 * The shared setup cases in tests/ng-mocks-faster use the real lists.
 */
describe('core.helpers:TestBed registrations', () => {
  it('reads the lists before the compiler is created', () => {
    class Host {}
    class FeatureModule {}
    const bed = getTestBed() as {
      _compiler?: object;
      _declarations?: unknown[];
      _imports?: unknown[];
    };
    const compiler = bed._compiler;
    try {
      bed._compiler = undefined;
      expect(getTestBedDeclarations()).toEqual([]);
      expect(getTestBedImports()).toEqual([]);

      bed._declarations = [Host];
      bed._imports = [FeatureModule];
      expect(getTestBedDeclarations()).toBe(bed._declarations);
      expect(getTestBedImports()).toBe(bed._imports);
    } finally {
      bed._compiler = compiler;
      delete bed._declarations;
      delete bed._imports;
    }
  });

  it('uses declarations exposed directly by TestBed', () => {
    class Host {}
    const bed = getTestBed() as {
      _compiler?: object;
      declarations?: unknown[];
    };
    const compiler = bed._compiler;
    try {
      bed._compiler = undefined;
      bed.declarations = [Host];
      expect(getTestBedDeclarations()).toBe(bed.declarations);
    } finally {
      bed._compiler = compiler;
      delete bed.declarations;
    }
  });
});
