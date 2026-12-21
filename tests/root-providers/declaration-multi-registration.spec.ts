import {
  inject,
  Injectable,
  InjectionToken,
  Injector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');
const PLUGIN = new InjectionToken<string>('plugin');

@Injectable({ providedIn: 'root' })
class RootService {}

class ModuleService {
  public readonly root = inject(RootService);
}

/**
 * Reading provider getters again during root lookup could change a registered multi entry.
 * Check that values, aliases, classes and lazy factories retain their keys and multi flags.
 * An unset strategy must allow Angular's fallback and repeated entries must share their instance.
 */
describe('root-providers:multi registration', () => {
  it('uses the constructor policy when a multi entry has no active alias', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    const recipe = {
      provide: ModuleService,
      multi: true,
      useExisting: undefined,
    };
    TestBed.configureTestingModule({ providers: [recipe] });
    const early = TestBed.inject(RootService);
    expect(isMockOf(early, RootService)).toBe(false);

    const result: unknown = TestBed.inject(ModuleService);
    expect(
      Array.isArray(result) && result[0] instanceof ModuleService,
    ).toBe(true);
    expect(
      Array.isArray(result) && isMockOf(result[0].root, RootService),
    ).toBe(true);
  });

  it('preserves the class selected after an optional alias on a repeated multi entry', async () => {
    class Plugin {}
    const plugins = new InjectionToken<Plugin[]>('plugins');
    let aliases = 0;
    let atSelection = 0;
    const recipe = {
      provide: plugins,
      multi: true,
      get useExisting() {
        aliases += 1;
        return undefined;
      },
      get useClass() {
        atSelection = aliases;
        return Plugin;
      },
    };
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({ providers: [recipe, recipe] });
    TestBed.inject(Injector);
    expect(atSelection).toBeGreaterThan(0);
    expect(aliases).toBe(atSelection);
    const result = TestBed.inject(plugins);
    expect(result.length).toBe(2);
    expect(result[0] instanceof Plugin).toBe(true);
    expect(result[0]).toBe(result[1]);
    expect(aliases).toBe(atSelection);
  });

  it('preserves an alias selected after an optional factory on a multi entry', async () => {
    let factories = 0;
    let atSelection = 0;
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    TestBed.configureTestingModule({
      providers: [
        { provide: PLUGIN, useValue: 'original' },
        {
          provide: PLUGINS,
          multi: true,
          get useFactory() {
            factories += 1;
            return undefined;
          },
          get useExisting() {
            atSelection = factories;
            return PLUGIN;
          },
        },
      ],
    });
    TestBed.inject(Injector);
    expect(atSelection).toBeGreaterThan(0);
    expect(factories).toBe(atSelection);
    const registered = factories;
    expect(TestBed.inject(PLUGINS)).toEqual(['original']);
    expect(factories).toBe(registered);
  });

  it('uses the keys from Angular registration when resolving multi values', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    let keys = 0;
    let flags = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          get provide() {
            keys += 1;
            return PLUGINS;
          },
          get multi() {
            flags += 1;
            return true;
          },
          useValue: 'value',
        },
      ],
    });
    TestBed.inject(Injector);
    const registered = [keys, flags];
    expect(TestBed.inject(PLUGINS)).toEqual(['value']);
    expect([keys, flags]).toEqual(registered);
  });

  it('retains the registration of a second multi provider until its factory runs', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    let calls = 0;
    let keys = 0;
    let flags = 0;
    TestBed.configureTestingModule({
      providers: [
        { provide: PLUGINS, multi: true, useValue: 'value' },
        {
          get provide() {
            keys += 1;
            return PLUGINS;
          },
          get multi() {
            flags += 1;
            return true;
          },
          useFactory: () => {
            calls += 1;
            return 'factory';
          },
        },
      ],
    });
    TestBed.inject(Injector);
    const registered = [keys, flags];
    expect(calls).toBe(0);
    expect(TestBed.inject(PLUGINS)).toEqual(['value', 'factory']);
    expect(calls).toBe(1);
    expect([keys, flags]).toEqual(registered);
  });

  it('uses the registered key and multi flag for an alias', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS);
    let keys = 0;
    let flags = 0;
    TestBed.configureTestingModule({
      providers: [
        { provide: PLUGIN, useValue: 'original' },
        {
          get provide() {
            keys += 1;
            return PLUGINS;
          },
          get multi() {
            flags += 1;
            return true;
          },
          useExisting: PLUGIN,
        },
      ],
    });
    TestBed.inject(Injector);
    const registered = [keys, flags];
    expect(TestBed.inject(PLUGINS)).toEqual(['original']);
    expect([keys, flags]).toEqual(registered);
  });
});
