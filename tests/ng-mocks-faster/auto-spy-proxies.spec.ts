import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockInstance, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

/**
 * A proxy can hide a descriptor or reject key enumeration entirely.
 * Check that only an opaque result requires a rebuild when the spy factory changes.
 */
describe('ngMocks.faster:auto-spy:callback proxies', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('opaque nested proxy', () => {
    ngMocks.faster();

    it('allows an opaque nested object in a callback result', async () => {
      const nested = new Proxy(
        {},
        {
          ownKeys: (): never => {
            throw new Error('unavailable');
          },
        },
      );
      const token = new InjectionToken<{ nested: object }>('opaque');
      MockInstance(token, () => ({ nested }));
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      // Resolving the token introduces the opaque value.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);

      const previous = ngMocks.get(token);
      expect(previous.nested === nested).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        expect((await builder) === compiled).toBe(false);
        const current = ngMocks.get(token);
        expect(current === previous).toBe(false);
        expect(current.nested === nested).toBe(true);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('hidden proxy descriptor', () => {
    ngMocks.faster();

    it('reuses a token value when a proxy hides a property descriptor', async () => {
      const hidden = Symbol('hidden');
      const token = new InjectionToken<{ label: string }>('proxy');
      MockInstance(
        token,
        () =>
          new Proxy(
            { label: 'visible', [hidden]: 'private' },
            {
              getOwnPropertyDescriptor: (target, key) =>
                key === hidden
                  ? undefined
                  : Object.getOwnPropertyDescriptor(target, key),
            },
          ),
      );
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.label).toBe('visible');
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token) === previous).toBe(true);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });
});
