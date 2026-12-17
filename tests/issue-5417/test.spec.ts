import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  echo() {
    return this.constructor.name;
  }
}

declare module 'ng-mocks' {
  interface IMockBuilderExtended {
    buildConfig(): this;
    buildModule(): this;
    compileTestBed(): this;
    customMock(value: string): this;
    discovery(): this;
  }
}

// @see https://github.com/help-me-mom/ng-mocks/issues/5417
// A way to extend MockBuilder
describe('issue-5417', () => {
  beforeAll(() => {
    MockBuilder.extend('customMock', (builder, [value]: [string]) => {
      builder.mock(TargetService, {
        echo: () => value,
      });
    });
  });
  afterAll(() => MockBuilder.extend('customMock'));

  describe('usage', () => {
    beforeEach(() => MockBuilder().customMock('mock'));

    it('uses custom logic', () => {
      const instance = ngMocks.get(TargetService);
      expect(instance.echo()).toEqual('mock');
    });
  });

  describe('core', () => {
    it('allows an extension to use the name buildConfig', () => {
      MockBuilder.extend('buildConfig', builder => {
        builder.customMock('configured');
      });
      try {
        const builder = MockBuilder();
        expect(builder.buildConfig()).toBe(builder);
        TestBed.configureTestingModule(builder.build());
        expect(ngMocks.get(TargetService).echo()).toBe('configured');
      } finally {
        MockBuilder.extend('buildConfig');
      }
    });

    it('allows an extension to use the name buildModule', () => {
      MockBuilder.extend('buildModule', () => undefined);
      try {
        const builder = MockBuilder();
        expect(builder.buildModule()).toBe(builder);
      } finally {
        MockBuilder.extend('buildModule');
      }
    });

    it('allows an extension to use the name compileTestBed', async () => {
      MockBuilder.extend('compileTestBed', builder => {
        builder.customMock('compiled');
      });
      try {
        const builder = MockBuilder();
        expect(builder.compileTestBed()).toBe(builder);
        await builder;
        expect(ngMocks.get(TargetService).echo()).toBe('compiled');
      } finally {
        MockBuilder.extend('compileTestBed');
      }
    });

    it('allows an extension to use the name discovery', () => {
      MockBuilder.extend('discovery', () => undefined);
      try {
        const builder = MockBuilder();
        expect(builder.discovery()).toBe(builder);
      } finally {
        MockBuilder.extend('discovery');
      }
    });

    it('throws on existing methods', () => {
      MockBuilder.extend('mock', () => undefined);
      try {
        MockBuilder();
        fail('an error expected');
      } catch (error) {
        expect((error as Error).message).toContain(
          'MockBuilder.mock is a base method',
        );
      }
      MockBuilder.extend('mock');
      expect(MockBuilder).not.toThrow();
    });

    it('chains customizations back to the initial instance', () => {
      const instance = MockBuilder();
      expect(
        instance.customMock('mock').provide([]).customMock('real'),
      ).toBe(instance);
    });
  });
});
