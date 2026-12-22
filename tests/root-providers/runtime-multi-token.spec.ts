import {
  Component,
  Directive,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');
const RESULT = new InjectionToken<string[]>('result');

@Directive({
  selector: '[localPlugins]',
  standalone: true,
  providers: [{ provide: PLUGINS, useValue: 'local', multi: true }],
})
class LocalPlugins {}

@Injectable()
class OptionalConsumer {
  public readonly plugins = inject(PLUGINS, { optional: true });
}

@Injectable()
class RequiredConsumer {
  public readonly plugins = inject(PLUGINS);
}

@NgModule({
  providers: [
    OptionalConsumer,
    RequiredConsumer,
    { provide: PLUGINS, useValue: 'real', multi: true },
  ],
})
class PluginModule {}

/**
 * A field initializer discovers the token only when Angular creates the service.
 * Use the same multi mock as a constructor dependency and preserve local registrations.
 */
describe('MockBuilder:runtime multi token', () => {
  MockInstance.scope();

  it('preserves a mocked multi registration when the test keeps all roots', async () => {
    await MockBuilder(OptionalConsumer, PluginModule).keep(
      NG_MOCKS_ROOT_PROVIDERS,
    );

    expect(ngMocks.get(OptionalConsumer).plugins).toEqual([]);
  });

  it('keeps the constructor dependency real alongside a mocked multi field', async () => {
    @Injectable({ providedIn: 'root' })
    class Settings {
      public readonly mode = 'real';
    }

    @Injectable()
    class ConfiguredConsumer {
      public readonly plugins = inject(PLUGINS);

      public constructor(public readonly settings: Settings) {}
    }

    await MockBuilder(ConfiguredConsumer)
      .mock(PluginModule)
      .keep(NG_MOCKS_ROOT_PROVIDERS);
    const consumer = ngMocks.get(ConfiguredConsumer);
    expect(consumer.plugins).toEqual([]);
    expect(consumer.settings.mode).toBe('real');
    expect(consumer.settings).toBe(TestBed.inject(Settings));
  });

  it('leaves the token absent when the module has no importer', async () => {
    @NgModule({
      providers: [
        { provide: PLUGINS, useValue: 'real', multi: true },
      ],
    })
    class Extras {}

    await MockBuilder()
      .mock(Extras, { dependency: true })
      .provide(OptionalConsumer);

    expect(ngMocks.get(OptionalConsumer).plugins).toBeNull();
  });

  it('provides an empty array for an optional lookup', async () => {
    await MockBuilder(OptionalConsumer, PluginModule);

    expect(ngMocks.get(OptionalConsumer).plugins).toEqual([]);
  });

  it('supplies the multi token to a factory that uses inject', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .provide({
        provide: RESULT,
        useFactory: () => inject(PLUGINS),
      });

    expect(ngMocks.get(RESULT)).toEqual([]);
  });

  it('supplies the multi token when a component requests the factory first', async () => {
    @Component({
      selector: 'plugin-consumer',
      standalone: true,
      template: '',
    })
    class Host {
      public readonly plugins = inject(RESULT);
    }

    await MockBuilder(Host)
      .mock(PluginModule)
      .provide({
        provide: RESULT,
        useFactory: () => inject(PLUGINS),
      });

    const fixture = TestBed.createComponent(Host);
    expect(fixture.componentInstance.plugins).toEqual([]);
    expect(ngMocks.get(RESULT)).toBe(
      fixture.componentInstance.plugins,
    );
  });

  it('customizes a multi token for a service kept after the module', async () => {
    await MockBuilder(null, PluginModule).keep(RequiredConsumer);
    MockInstance(PLUGINS, () => ['mock']);

    expect(ngMocks.get(RequiredConsumer).plugins).toEqual(['mock']);
  });

  it('customizes a required multi token before its first lookup', async () => {
    await MockBuilder(RequiredConsumer, PluginModule);
    MockInstance(PLUGINS, () => ['mock']);

    const plugins = ngMocks.get(RequiredConsumer).plugins;
    expect(plugins).toEqual(['mock']);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('keeps the original array when the multi token is kept', async () => {
    await MockBuilder(RequiredConsumer, PluginModule).keep(PLUGINS);

    expect(ngMocks.get(RequiredConsumer).plugins).toEqual(['real']);
  });

  it('uses a multi provider added after the builder configuration', async () => {
    await MockBuilder(RequiredConsumer, PluginModule);
    TestBed.configureTestingModule({
      providers: [
        { provide: PLUGINS, useValue: 'local', multi: true },
      ],
    });

    expect(ngMocks.get(RequiredConsumer).plugins).toEqual(['local']);
  });

  it('leaves an excluded multi token absent', async () => {
    await MockBuilder(OptionalConsumer, PluginModule).exclude(
      PLUGINS,
    );

    expect(ngMocks.get(OptionalConsumer).plugins).toBeNull();
  });

  it('does not expose a directive multi provider to a module service', async () => {
    await MockBuilder(OptionalConsumer).mock(LocalPlugins);

    expect(ngMocks.get(OptionalConsumer).plugins).toBeNull();
  });
});
