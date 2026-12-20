import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  importProvidersFrom,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterModule, ROUTES } from '@angular/router';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Component({
  selector: 'route-plugins',
  standalone: true,
  template: '',
})
class PageComponent {}

/**
 * A route can repeat a multi provider imported from a module and also register a separate copy.
 * The test compares mock instances and call counts with Angular's injector. It checks all three
 * entries and ensures that creating the mocks never runs the original factory.
 */
describe('routing-resolver:multi providers', () => {
  it('shares a repeated route recipe without merging separate registrations', async () => {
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
    @NgModule({ providers: [shared] })
    class PluginsModule {}

    const providers = [
      importProvidersFrom(PluginsModule),
      { ...shared },
      shared,
    ];
    const native = createEnvironmentInjector(
      providers,
      TestBed.inject(EnvironmentInjector),
    );
    const original = native.get(plugins);
    const expectedCalls = calls;
    expect(original.length).toBe(3);
    expect(original[0]).not.toBe(original[1]);
    native.destroy();
    TestBed.resetTestingModule();

    let mocks = 0;
    ngMocks.defaultMock(plugins, () => {
      mocks += 1;
      return [];
    });
    try {
      const routes = RouterModule.forChild([
        { path: 'plugins', component: PageComponent, providers },
      ]);
      await MockBuilder(routes, []).mock(plugins);
      const route = ngMocks.get(ROUTES)[0][0];
      const injector = createEnvironmentInjector(
        route.providers!,
        TestBed.inject(EnvironmentInjector),
      );
      try {
        const values = injector.get(plugins);
        expect(values.length).toBe(3);
        expect(values[0]).not.toBe(values[1]);
        expect(values[0] === values[2]).toBe(
          original[0] === original[2],
        );
        expect(mocks).toBe(expectedCalls);
        expect(calls).toBe(expectedCalls);
      } finally {
        injector.destroy();
      }
    } finally {
      ngMocks.defaultMock(plugins);
    }
  });
});
