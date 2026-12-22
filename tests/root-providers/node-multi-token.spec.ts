import {
  Component,
  ENVIRONMENT_INITIALIZER,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockInstance,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');
const RESULT = new InjectionToken<string[]>('result');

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
 * A component can request a provider in its constructor or later from its node injector.
 * Both paths must see the module multi mock without changing the root policy or suppressing initializers.
 */
describe('MockBuilder:node multi token', () => {
  MockInstance.scope();

  it('can inject an omitted multi token while creating an initializer', async () => {
    let observed: string[] | undefined;
    await MockBuilder()
      .mock(PluginModule)
      .provide({
        provide: ENVIRONMENT_INITIALIZER,
        multi: true,
        useFactory: () => {
          const plugins = inject(PLUGINS);
          return () => {
            observed = plugins;
          };
        },
      });
    const plugins = TestBed.inject(PLUGINS);
    expect(observed).toEqual([]);
    expect(observed).toBe(plugins);
  });

  it('preserves imported and supplied initializer order and shares the same array', async () => {
    const calls: string[] = [];
    const observed: string[][] = [];
    @NgModule({
      providers: [
        {
          provide: ENVIRONMENT_INITIALIZER,
          multi: true,
          useFactory: () => {
            calls.push('import factory');
            const plugins = inject(PLUGINS);
            return () => {
              calls.push('import callback');
              observed.push(plugins);
            };
          },
        },
      ],
    })
    class SettingsModule {}

    await MockBuilder()
      .mock(PluginModule)
      .provide({
        provide: ENVIRONMENT_INITIALIZER,
        multi: true,
        useFactory: () => {
          calls.push('local factory');
          const plugins = inject(PLUGINS);
          return () => {
            calls.push('local callback');
            observed.push(plugins);
          };
        },
      })
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({ imports: [SettingsModule] });
      });

    const plugins = TestBed.inject(PLUGINS);
    expect(plugins).toEqual([]);
    expect(observed[0]).toBe(plugins);
    expect(observed[1]).toBe(plugins);
    expect(calls).toEqual([
      'import factory',
      'local factory',
      'import callback',
      'local callback',
    ]);
  });

  it('mocks a root requested by the first initializer factory', async () => {
    @Injectable({ providedIn: 'root' })
    class RootService {}

    let observed: RootService | undefined;
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: ENVIRONMENT_INITIALIZER,
        multi: true,
        useFactory: () => {
          const service = inject(RootService);
          return () => {
            observed = service;
          };
        },
      });
    const root = TestBed.inject(RootService);
    expect(isMockOf(root, RootService)).toBe(true);
    expect(observed).toBe(root);
  });

  it('uses the same root policy when another module omits a multi token', async () => {
    @Injectable({ providedIn: 'root' })
    class RootService {}

    let observed: RootService | undefined;
    await MockBuilder()
      .mock(PluginModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: ENVIRONMENT_INITIALIZER,
        multi: true,
        useFactory: () => {
          const service = inject(RootService);
          return () => {
            observed = service;
          };
        },
      });
    const root = TestBed.inject(RootService);
    expect(isMockOf(root, RootService)).toBe(true);
    expect(observed).toBe(root);
  });

  it('runs a supplied initializer alongside the runtime root mocks', async () => {
    let moduleCalls = 0;
    let localCalls = 0;
    @Injectable({ providedIn: 'root' })
    class RootService {}

    @NgModule({
      providers: [
        {
          provide: ENVIRONMENT_INITIALIZER,
          multi: true,
          useValue: () => moduleCalls++,
        },
      ],
    })
    class Feature {}

    @Component({
      selector: 'plugin-initializer',
      standalone: true,
      template: '',
    })
    class Host {
      public readonly root = inject(RootService);
    }

    await MockBuilder(Host)
      .mock(Feature)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: ENVIRONMENT_INITIALIZER,
        multi: true,
        useValue: () => localCalls++,
      });
    const host = TestBed.createComponent(Host).componentInstance;
    expect(isMockOf(host.root, RootService)).toBe(true);
    expect(moduleCalls).toBe(0);
    expect(localCalls).toBe(1);
  });

  it('supplies a component provider during construction with a scoped root policy', async () => {
    @Component({
      selector: 'plugin-eager-owner',
      standalone: true,
      template: '',
      providers: [RequiredConsumer],
    })
    class Host {
      public readonly consumer = inject(RequiredConsumer);
    }

    await MockBuilder()
      .keep(Host, { shallow: false, rootDependencies: 'keep' })
      .mock(PluginModule);
    expect(
      TestBed.createComponent(Host).componentInstance.consumer
        .plugins,
    ).toEqual([]);
  });

  it('supplies a lazy component provider after construction', async () => {
    @Component({
      selector: 'plugin-lazy-owner',
      standalone: true,
      template: '',
      providers: [RequiredConsumer],
    })
    class Host {}

    await MockBuilder()
      .keep(Host, { shallow: false })
      .mock(PluginModule);
    const node = TestBed.createComponent(Host).debugElement;
    expect(node.injector.get(RequiredConsumer).plugins).toEqual([]);
  });

  it('supplies a lazy view factory after construction', async () => {
    @Component({
      selector: 'plugin-view-owner',
      standalone: true,
      template: '',
      viewProviders: [
        { provide: RESULT, useFactory: () => inject(PLUGINS) },
      ],
    })
    class Host {}

    await MockBuilder()
      .keep(Host, { shallow: false })
      .mock(PluginModule);
    const node = TestBed.createComponent(Host).debugElement;
    expect(node.injector.get(RESULT)).toEqual([]);
  });

  it('keeps root dependencies without losing a standalone component multi token', async () => {
    @Component({
      selector: 'plugin-kept-roots',
      standalone: true,
      template: '',
    })
    class Host {
      public readonly plugins = inject(PLUGINS);
    }

    await MockBuilder(Host)
      .mock(PluginModule)
      .keep(Host, { rootDependencies: 'keep' });

    expect(
      TestBed.createComponent(Host).componentInstance.plugins,
    ).toEqual([]);
  });

  it('preserves the declaration root policy for an unrelated alias and factory', async () => {
    let constructions = 0;
    let calls = 0;

    @Injectable({ providedIn: 'root' })
    class SharedService {
      public readonly label = 'real';
      public constructor() {
        constructions += 1;
      }
    }

    const ALIAS = new InjectionToken<SharedService>('alias');
    const SECOND_ALIAS = new InjectionToken<SharedService>(
      'second alias',
    );
    const FACTORY = new InjectionToken<SharedService>('factory');

    @Component({
      selector: 'plugin-root-constructor',
      standalone: true,
      template: '',
    })
    class ConstructorTarget {
      public constructor(public readonly shared: SharedService) {}
    }

    @Component({
      selector: 'plugin-root-field',
      standalone: true,
      template: '',
    })
    class FieldTarget {
      public readonly secondAlias = inject(SECOND_ALIAS);
      public readonly alias = inject(ALIAS);
      public readonly factory = inject(FACTORY);
      public readonly shared = inject(SharedService);
    }

    // The omitted plugin token must leave the field's own factory dependencies intact.
    await MockBuilder(ConstructorTarget)
      .mock(PluginModule)
      .keep(FieldTarget, { rootDependencies: 'keep' })
      .provide({ provide: ALIAS, useExisting: SharedService })
      .provide({ provide: SECOND_ALIAS, useExisting: ALIAS })
      .provide({
        provide: FACTORY,
        deps: [SharedService],
        useFactory: (shared: SharedService) => {
          calls += 1;
          return shared;
        },
      });

    const target =
      TestBed.createComponent(FieldTarget).componentInstance;
    expect(target.shared.label).toBe('real');
    expect(target.alias).toBe(target.shared);
    expect(target.factory).toBe(target.shared);
    expect(target.secondAlias).toBe(target.shared);
    expect(calls).toBe(1);
    expect(constructions).toBe(1);
  });
});
