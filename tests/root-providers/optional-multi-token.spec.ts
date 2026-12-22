import {
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
  Optional,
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

@Injectable()
class Consumer {
  public constructor(
    @Optional()
    @Inject(PLUGINS)
    public readonly plugins: string[] | null,
  ) {}
}

@NgModule({
  providers: [
    Consumer,
    { provide: PLUGINS, useValue: 'real', multi: true },
  ],
})
class PluginModule {}

/**
 * A mocked module drops the real multi recipes but keeps their registration.
 * Optional consumers still need the mock array and any MockInstance customization.
 */
describe('MockBuilder:optional multi token', () => {
  MockInstance.scope();

  it('uses the multi registration from a configured module without running the original factory', async () => {
    let calls = 0;
    @NgModule({})
    class ConfiguredModule {}

    await MockBuilder(Consumer).mock({
      ngModule: ConfiguredModule,
      providers: [
        {
          provide: PLUGINS,
          multi: true,
          useFactory: () => {
            calls += 1;
            return 'original';
          },
        },
      ],
    });

    expect(ngMocks.get(Consumer).plugins).toEqual([]);
    expect(calls).toBe(0);
  });

  it('keeps the module multi mock when the test keeps all roots', async () => {
    await MockBuilder(Consumer, PluginModule).keep(
      NG_MOCKS_ROOT_PROVIDERS,
    );

    expect(ngMocks.get(Consumer).plugins).toEqual([]);
  });

  it('uses the multi provider added after the builder configuration', async () => {
    // View Engine compiles the module in compileComponents. Register both stages first.
    TestBed.configureTestingModule(
      MockBuilder(Consumer, PluginModule).build(),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: PLUGINS, useValue: 'local', multi: true },
      ],
    });
    await TestBed.compileComponents();

    expect(ngMocks.get(Consumer).plugins).toEqual(['local']);
  });

  it('ignores a mocked dependency that has no importer', async () => {
    @NgModule({
      providers: [
        { provide: PLUGINS, useValue: 'real', multi: true },
      ],
    })
    class Extras {}

    await MockBuilder()
      .mock(Extras, { dependency: true })
      .provide(Consumer);

    expect(ngMocks.get(Consumer).plugins).toBeNull();
  });

  it('creates an empty array for an optional factory dependency', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .provide({
        provide: RESULT,
        useFactory: (plugins: string[] | null) => plugins,
        deps: [[new Optional(), PLUGINS]],
      });
    expect(ngMocks.get(RESULT)).toEqual([]);
  });

  it('customizes the optional multi value before constructing the consumer', async () => {
    await MockBuilder(Consumer, PluginModule);
    MockInstance(PLUGINS, () => ['mock']);
    expect(ngMocks.get(Consumer).plugins).toEqual(['mock']);
  });
});
