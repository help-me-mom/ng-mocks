import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken('TOKEN');

describe('ngMocks.faster', () => {
  describe('retry after a compilation error', () => {
    ngMocks.faster();

    it('retries the same builder after a reset', async () => {
      let calls = 0;
      const builder = MockBuilder().beforeCompileComponents(() => {
        calls += 1;
        if (calls === 1) {
          throw new Error('first attempt');
        }
      });
      try {
        await builder;
        fail('expected a compilation error');
      } catch (error) {
        expect((error as Error).message).toBe('first attempt');
      }
      TestBed.resetTestingModule();
      await builder;
      expect(calls).toBe(2);
    });
  });

  describe('no customizations', () => {
    ngMocks.faster();
    ngMocks.throwOnConsole('warn');

    it('does nothing on reset', () => {
      expect(() => {
        TestBed.resetTestingModule();
      }).not.toThrow();
    });
  });

  describe('with customizations', () => {
    beforeAll(() =>
      TestBed.configureTestingModule({
        providers: [
          {
            provide: TOKEN,
            useValue: true,
          },
        ],
      }),
    );

    describe('reset block', () => {
      ngMocks.faster();

      it('works in clear reset', () => {
        try {
          ngMocks.get(TOKEN);
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            'Cannot find an instance via ngMocks.get(TOKEN)',
          );
        }
      });
    });
  });
});
