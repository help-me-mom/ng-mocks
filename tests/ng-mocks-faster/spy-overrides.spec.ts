/* eslint-disable no-console */

import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

const warning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

/**
 * A fresh spy supplied through MockInstance can use the same compiled module.
 * A method already copied into a live service must be replaced when the spy changes.
 * Check the selected spy, compilation reuse and the warning for the stale service.
 */
describe('ngMocks.faster:spy overrides', () => {
  describe('per-test spy', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');
    MockInstance.scope();

    let compilations = 0;
    let read: TargetService['read'];
    const builder = MockBuilder()
      .mock(TargetService)
      .beforeCompileComponents(() => {
        compilations += 1;
      });

    beforeEach(() => {
      read = MockService(TargetService).read;
      MockInstance(TargetService, 'read', read);
      return builder;
    });

    it('calls the spy configured for this test', () => {
      ngMocks.get(TargetService).read();
      expect(read).toHaveBeenCalledTimes(1);
      expect(compilations).toBe(1);
    });

    it('uses a fresh spy without recompiling the module', () => {
      expect(ngMocks.get(TargetService).read).toBe(read);
      expect(read).not.toHaveBeenCalled();
      expect(compilations).toBe(1);
    });
  });

  describe('spy supplied to the builder', () => {
    ngMocks.faster();
    ngMocks.ignoreOnConsole('warn');

    it('warns when the injector would return the previous spy', async () => {
      const partial = { read: MockService(TargetService).read };
      const builder = MockBuilder().mock(TargetService, partial);
      const compiled = await builder;
      const first = ngMocks.get(TargetService);
      expect(first.read).toBe(partial.read);
      TestBed.resetTestingModule();

      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      partial.read = MockService(TargetService).read;
      expect((await builder) === compiled).toBe(false);
      expect(ngMocks.get(TargetService).read).toBe(partial.read);
      expect(first.read).not.toBe(partial.read);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(warning);
    });
  });
});
