import {
  Component,
  Directive,
  EnvironmentInjector,
  Inject,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockInstance, ngMocks } from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');

@Injectable()
class Consumer {
  public constructor(
    @Inject(PLUGINS) public readonly plugins: string[],
  ) {}
}

@Injectable()
class DynamicConsumer {
  public readonly plugins = inject(PLUGINS);
}

@NgModule({
  providers: [
    Consumer,
    DynamicConsumer,
    { provide: PLUGINS, useValue: 'real', multi: true },
  ],
})
class PluginModule {}

/**
 * Optional lookups use the fallback only when a token is absent.
 * A mock registered for a constructor or created at runtime must have one identity in the injector.
 */
describe('MockBuilder:environment multi token', () => {
  MockInstance.scope();

  it('returns a registered multi mock from an optional injector lookup', async () => {
    await MockBuilder(Consumer, PluginModule);
    const plugins = ngMocks.get(Consumer).plugins;
    const injector = TestBed.inject(EnvironmentInjector);
    expect(plugins).toEqual([]);
    expect(injector.get(PLUGINS)).toBe(plugins);
    expect(injector.get(PLUGINS, null, { optional: true })).toBe(
      plugins,
    );
  });

  it('uses the same instance when a functional dependency requests it first', async () => {
    await MockBuilder(Consumer, PluginModule);
    const plugins = TestBed.runInInjectionContext(() =>
      inject(PLUGINS, { optional: true }),
    );
    expect(plugins).toEqual([]);
    expect(plugins).toBe(ngMocks.get(Consumer).plugins);
  });

  it('returns a runtime mock without losing the customized array', async () => {
    await MockBuilder(DynamicConsumer, PluginModule);
    MockInstance(PLUGINS, () => ['test']);
    const plugins = ngMocks.get(DynamicConsumer).plugins;
    expect(plugins).toEqual(['test']);
    expect(
      TestBed.runInInjectionContext(() =>
        inject(PLUGINS, { optional: true }),
      ),
    ).toBe(plugins);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('preserves the fallback only for the directive from a kept module', async () => {
    @Directive({ selector: '[libraryPlugins]', standalone: true })
    class LibraryPlugins {
      public readonly plugins = inject(PLUGINS, { optional: true });
    }

    @NgModule({
      imports: [LibraryPlugins],
      exports: [LibraryPlugins],
    })
    class LibraryModule {}

    @Component({
      selector: 'library-plugin-host',
      standalone: false,
      template: '<div libraryPlugins></div>',
    })
    class Host {}

    await MockBuilder([Host, Consumer, LibraryModule], PluginModule);
    const plugins = ngMocks.get(Consumer).plugins;
    expect(plugins).toEqual([]);
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(
      ngMocks.findInstance(fixture, LibraryPlugins).plugins,
    ).toBeNull();
    expect(
      TestBed.runInInjectionContext(() =>
        inject(PLUGINS, { optional: true }),
      ),
    ).toBe(plugins);
  });
});
