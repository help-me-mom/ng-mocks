import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('defaults');
const UNUSED = new InjectionToken<string>('unused');

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('issue-15719:default mocks', () => {
  afterEach(() => {
    ngMocks.defaultMock(TOKEN);
    ngMocks.defaultMock(UNUSED);
  });

  it('replaces an instantiated default after reset', async () => {
    const builder = MockBuilder().mock(TOKEN);
    ngMocks.defaultMock(TOKEN, () => 'first');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('first');
    TestBed.resetTestingModule();

    ngMocks.defaultMock(TOKEN);
    ngMocks.defaultMock(TOKEN, () => 'second');
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('second');
  });

  describe('faster', () => {
    ngMocks.faster();

    it('replaces an instantiated default after reset', async () => {
      const builder = MockBuilder().mock(TOKEN);
      ngMocks.defaultMock(TOKEN, () => 'first');
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('first');
      TestBed.resetTestingModule();

      ngMocks.defaultMock(TOKEN);
      ngMocks.defaultMock(TOKEN, () => 'second');
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('second');
    });

    it('reuses the injector after changing an unused default', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock(TOKEN)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      ngMocks.defaultMock(TOKEN, () => 'current');
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('current');
      TestBed.resetTestingModule();

      ngMocks.defaultMock(UNUSED, () => 'unused');
      await builder;
      expect(ngMocks.get(TOKEN)).toBe('current');
      expect(compilations).toBe(1);
    });
  });
});
