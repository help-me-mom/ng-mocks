import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * Copying a repeated multi provider could change how many instances Angular creates.
 * Compare module entries and factory call counts for repeated and distinct provider objects.
 * View providers must still yield independent instances within and across elements.
 */
describe('MockBuilder:multi identity', () => {
  it('keeps repeated view recipes separate on each element', async () => {
    const plugins = new InjectionToken<object[]>('plugins');
    const shared = {
      provide: plugins,
      multi: true,
      useFactory: () => ({}),
    };
    @Component({
      selector: 'plugin-host',
      ['standalone' as never]: false,
      template: '',
      viewProviders: [shared, shared],
    })
    class PluginComponent {}

    // The default mock for an opaque token is undefined. Give each factory an observable result.
    ngMocks.defaultMock(plugins, () => []);
    try {
      await MockBuilder(PluginComponent).mock(plugins);
      const fixture = MockRender(
        '<plugin-host></plugin-host><plugin-host></plugin-host>',
      );
      const hosts = ngMocks.findAll(fixture, PluginComponent);
      const first = ngMocks.get(hosts[0], plugins);
      const second = ngMocks.get(hosts[1], plugins);
      expect(first.length).toBe(2);
      expect(second.length).toBe(2);
      expect(first[0]).not.toBe(first[1]);
      expect(first[0]).not.toBe(second[0]);
    } finally {
      ngMocks.defaultMock(plugins);
    }
  });

  it('shares a repeated module recipe without merging separate registrations', async () => {
    const plugins = new InjectionToken<object[]>('plugins');
    let calls = 0;
    const shared = {
      provide: plugins,
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    @NgModule({ providers: [shared, { ...shared }, shared] })
    class PluginsModule {}

    TestBed.configureTestingModule({ imports: [PluginsModule] });
    const original = ngMocks.get(plugins);
    const expectedCalls = calls;
    expect(original.length).toBe(3);
    expect(original[0]).not.toBe(original[1]);
    TestBed.resetTestingModule();

    let mocks = 0;
    ngMocks.defaultMock(plugins, () => {
      mocks += 1;
      return [];
    });
    try {
      await MockBuilder().mock(PluginsModule).mock(plugins);
      const values = ngMocks.get(plugins);
      expect(values.length).toBe(3);
      expect(values[0]).not.toBe(values[1]);
      expect(values[0] === values[2]).toBe(
        original[0] === original[2],
      );
      expect(mocks).toBe(expectedCalls);
      expect(calls).toBe(expectedCalls);
    } finally {
      ngMocks.defaultMock(plugins);
    }
  });
});
