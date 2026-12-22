import {
  CUSTOM_ELEMENTS_SCHEMA,
  InjectionToken,
} from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import funcGetGlobal from '../common/func.get-global';
import ngMocksUniverse from '../common/ng-mocks-universe';

import installFaster from './mock-helper.faster-install';

/**
 * View Engine stores configuration on TestBed before it creates a compiler.
 * The root runner always has an Ivy compiler and a beforeEach hook. Reproduce
 * the earlier setup phase for the resets in ng-mocks-faster/native-configuration.
 */
describe('mock-helper.faster:early TestBed configuration', () => {
  let original: typeof ngMocksUniverse.global;

  beforeEach(() => {
    original = ngMocksUniverse.global;
    ngMocksUniverse.global = new Map(original);
    ngMocksUniverse.global.set('bullet', true);
    ngMocksUniverse.global.set('bullet:stack', []);
  });

  afterEach(() => {
    ngMocksUniverse.global = original;
  });

  it('installs the TestBed hooks before a runner provides beforeEach', () => {
    const runner = funcGetGlobal();
    const before = runner.beforeEach;
    const bed = TestBed as typeof TestBed & {
      ngMocksFasterInstalled: boolean;
    };
    const configure = bed.configureTestingModule;
    const reset = bed.resetTestingModule;
    try {
      runner.beforeEach = undefined;
      bed.ngMocksFasterInstalled = false;
      installFaster();
      expect(bed.ngMocksFasterInstalled).toBe(true);
      expect(bed.configureTestingModule).not.toBe(configure);
      expect(bed.resetTestingModule).not.toBe(reset);
      const current = bed.configureTestingModule;
      installFaster();
      expect(bed.configureTestingModule).toBe(current);
    } finally {
      runner.beforeEach = before;
      bed.ngMocksFasterInstalled = true;
      bed.configureTestingModule = configure;
      bed.resetTestingModule = reset;
    }
  });

  it('discards an early schema before the next injector is created', () => {
    const bed = getTestBed() as {
      _compiler?: object;
      _schemas?: unknown[];
    };
    const compiler = bed._compiler;
    const hooks = installFaster();
    // View Engine appends the first schema before a module factory exists.
    hooks.before.push(() => metadata => {
      bed._schemas = metadata.schemas;
      return TestBed;
    });
    try {
      bed._compiler = undefined;
      TestBed.configureTestingModule({
        schemas: [CUSTOM_ELEMENTS_SCHEMA],
      });
      expect(bed._schemas).toEqual([CUSTOM_ELEMENTS_SCHEMA]);
      expect(ngMocksUniverse.global.has('bullet:native')).toBe(true);
      TestBed.resetTestingModule();
      expect(ngMocksUniverse.global.get('bullet:reset').local).toBe(
        true,
      );
    } finally {
      hooks.before.pop();
      delete bed._schemas;
      bed._compiler = compiler;
    }

    const token = new InjectionToken<string>('unconfigured');
    expect(TestBed.inject(token, null)).toBeNull();
    expect(ngMocksUniverse.global.has('bullet:reset')).toBe(false);
    expect(ngMocksUniverse.global.has('bullet:native')).toBe(false);
  });

  it('finishes a reset from a previous runner before registering a provider', () => {
    const token = new InjectionToken<string>('fresh');
    // Older package entries leave a boolean reset marker in the shared worker.
    ngMocksUniverse.global.set('bullet:reset', true);
    TestBed.configureTestingModule({
      providers: [{ provide: token, useValue: 'current' }],
    });
    expect(TestBed.inject(token)).toBe('current');
    expect(ngMocksUniverse.global.get('bullet:reset')).toBe(
      'applied',
    );
  });
});
