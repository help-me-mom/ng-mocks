import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockInstance, ngMocks } from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');
const ACTIVE = new InjectionToken<string[]>('active plugins');

@NgModule({
  providers: [{ provide: PLUGINS, useValue: 'real', multi: true }],
})
class PluginModule {}

@NgModule({})
class AppModule {}

@NgModule({
  providers: [
    { provide: PLUGINS, useValue: 'real', multi: true },
    { provide: ACTIVE, useExisting: PLUGINS },
  ],
})
class ActivePluginsModule {}

/**
 * An alias depends on its target even when a mocked module omitted the multi provider.
 * Both tokens should resolve to the same array and respect an explicit registration.
 */
describe('root-providers:omitted multi alias', () => {
  MockInstance.scope();

  it('returns the empty array through an alias', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .provide({ provide: ACTIVE, useExisting: PLUGINS });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('resolves an alias added in the compilation callback', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [{ provide: ACTIVE, useExisting: PLUGINS }],
        });
      });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('can inject the target before reading a late alias', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [{ provide: ACTIVE, useExisting: PLUGINS }],
        });
      });
    const plugins = ngMocks.get(PLUGINS);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(ACTIVE)).toBe(plugins);
  });

  it('drops the target if the compilation callback replaces the builder alias', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .provide({ provide: ACTIVE, useExisting: PLUGINS })
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [{ provide: ACTIVE, useValue: ['local'] }],
        });
      });
    expect(ngMocks.get(ACTIVE)).toEqual(['local']);
    expect(ngMocks.findInstance(PLUGINS, undefined)).toBeUndefined();
  });

  it('resolves an alias added to the generated module metadata', () => {
    const metadata = MockBuilder().mock(PluginModule).build();
    metadata.providers!.push({
      provide: ACTIVE,
      useExisting: PLUGINS,
    });
    TestBed.configureTestingModule(metadata);
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('shares the customized alias target with a later factory dependency', async () => {
    const result = new InjectionToken<string[]>('factory result');
    let calls = 0;
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [
            { provide: ACTIVE, useExisting: PLUGINS },
            {
              provide: result,
              deps: [PLUGINS],
              useFactory: (plugins: string[]) => plugins,
            },
          ],
        });
      });
    MockInstance(PLUGINS, () => {
      calls += 1;
      return ['mock'];
    });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual(['mock']);
    expect(ngMocks.get(result)).toBe(plugins);
    expect(calls).toBe(1);
  });

  it('resolves a forwarded alias target supplied before compilation', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [
            {
              provide: ACTIVE,
              useExisting: forwardRef(() => PLUGINS),
            },
          ],
        });
      });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('resolves an alias supplied by a forwarded recipe', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [
            forwardRef(() => ({
              provide: ACTIVE,
              useExisting: PLUGINS,
            })),
          ],
        });
      });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('leaves the target absent when a later value replaces the alias', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [
            { provide: ACTIVE, useExisting: PLUGINS },
            { provide: ACTIVE, useValue: ['local'] },
          ],
        });
      });
    expect(ngMocks.get(ACTIVE)).toEqual(['local']);
    expect(ngMocks.findInstance(PLUGINS, undefined)).toBeUndefined();
  });

  it('resolves an alias added with a module override', async () => {
    await MockBuilder(AppModule)
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.overrideModule(AppModule, {
          add: {
            providers: [{ provide: ACTIVE, useExisting: PLUGINS }],
          },
        });
      });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('respects a multi registration added with the alias before compilation', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .beforeCompileComponents(bed => {
        bed.configureTestingModule({
          providers: [
            { provide: ACTIVE, useExisting: PLUGINS },
            { provide: PLUGINS, useValue: 'added', multi: true },
          ],
        });
      });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual(['added']);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('resolves a kept alias from the mocked module', async () => {
    await MockBuilder(ACTIVE, ActivePluginsModule);
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual([]);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });

  it('uses an explicit multi registration through the alias', async () => {
    await MockBuilder()
      .mock(PluginModule)
      .provide({ provide: ACTIVE, useExisting: PLUGINS })
      .provide({ provide: PLUGINS, useValue: 'local', multi: true });
    const plugins = ngMocks.get(ACTIVE);
    expect(plugins).toEqual(['local']);
    expect(ngMocks.get(PLUGINS)).toBe(plugins);
  });
});
