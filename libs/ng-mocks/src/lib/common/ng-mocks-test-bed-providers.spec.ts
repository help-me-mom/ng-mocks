import { forwardRef, Injectable, NgModule } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import { ngMocks } from '../mock-helper/mock-helper';

import { refreshProviderDefaults } from './ng-mocks-template-overrides';
import { applyProviderDefaults } from './ng-mocks-test-bed-providers';
import ngMocksUniverse from './ng-mocks-universe';

@Injectable({ providedIn: 'root' })
class TargetService {}

const moduleService = new TargetService();

@NgModule({
  providers: [{ provide: TargetService, useValue: moduleService }],
})
class TargetModule {}

describe('ng-mocks-test-bed-providers', () => {
  it('discards deferred providers when View Engine resets before compilation', () => {
    // View Engine reuses the same TestBed instance for subsequent modules.
    // The root suite runs on Ivy, so supply just the legacy compiler entry.
    const bed = getTestBed() as {
      _compiler?: object;
      _imports?: unknown[];
      _createCompilerAndModule?: () => void;
    };
    const compiler = bed._compiler;
    const compile = () => undefined;
    let reads = 0;
    ngMocks.globalMock(TargetService);
    try {
      bed._compiler = undefined;
      bed._imports = [];
      bed._createCompilerAndModule = compile;
      applyProviderDefaults(
        {
          providers: [
            forwardRef(() => {
              reads += 1;
              return TargetService;
            }),
          ],
        },
        [TargetService],
      );
      bed._compiler = compiler;
      TestBed.resetTestingModule();

      expect(bed._createCompilerAndModule).toBe(compile);
      bed._createCompilerAndModule();
      expect(reads).toBe(0);
    } finally {
      delete bed._imports;
      delete bed._createCompilerAndModule;
      ngMocks.globalWipe(TargetService);
    }
  });

  it('uses the imported provider before the module resolver is available', () => {
    // View Engine queues module metadata before it creates the compiler.
    // The shared tests exercise the actual legacy TestBed.
    const bed = getTestBed() as {
      _compiler?: { resolvers?: object };
      _moduleOverrides?: Array<
        [typeof TargetModule, { set: NgModule }]
      >;
    };
    const compiler = bed._compiler;
    ngMocks.globalMock(TargetService);
    try {
      TestBed.configureTestingModule({ imports: [TargetModule] });
      bed._compiler = undefined;
      refreshProviderDefaults();
      bed._compiler = {};
      refreshProviderDefaults();
      bed._compiler = { resolvers: {} };
      refreshProviderDefaults();
      bed._moduleOverrides = [
        [TargetModule, { set: { providers: [] } }],
        [TargetModule, { set: { providers: [TargetService] } }],
      ];
      refreshProviderDefaults();
      bed._compiler = compiler;
      expect(TestBed.inject(TargetService)).toBe(moduleService);
    } finally {
      bed._compiler = compiler;
      delete bed._moduleOverrides;
      ngMocks.globalWipe(TargetService);
    }
  });

  it('keeps an explicit registration made before the first global default', () => {
    // The shared suite registers global mocks at file scope. Start with an empty registry.
    const defaults = ngMocksUniverse.getDefaults();
    ngMocksUniverse.global.set('defaults', new Map());
    try {
      const service = new TargetService();
      TestBed.configureTestingModule({
        providers: [{ provide: TargetService, useValue: service }],
      });
      ngMocks.globalMock(TargetService);
      TestBed.configureTestingModule({});

      expect(TestBed.inject(TargetService)).toBe(service);
    } finally {
      ngMocksUniverse.global.set('defaults', defaults);
    }
  });
});
