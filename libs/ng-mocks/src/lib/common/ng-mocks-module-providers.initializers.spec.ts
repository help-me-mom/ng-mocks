import { inject, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder } from '../mock-builder/mock-builder';

import { NG_MOCKS_TOUCHES } from './core.tokens';
import { applyProviderDefaults } from './ng-mocks-test-bed-providers';

/**
 * A TestBed can combine builders or receive an alias without an
 * initializer. Check these registration orders separately from
 * the application initializers in tests/root-providers/node-multi-token.
 */
describe('ng-mocks-module-providers:initializers', () => {
  it('resolves an alias without an initializer', () => {
    const plugins = new InjectionToken<string[]>('plugins');
    const alias = new InjectionToken<string[]>('alias');
    applyProviderDefaults({}, [], {
      explicit: new Map(),
      omittedMulti: new Set([plugins]),
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: NG_MOCKS_TOUCHES, useValue: new Set() },
        { provide: alias, useExisting: plugins },
      ],
    });

    const target = TestBed.inject(plugins);
    expect(target).toEqual([]);
    expect(TestBed.inject(alias)).toBe(target);
  });

  it('applies both builder initializers to the same injector', () => {
    const plugins = new InjectionToken<string[]>('plugins');
    const languages = new InjectionToken<string[]>('languages');
    const first = new InjectionToken<string[]>('first');
    const second = new InjectionToken<string[]>('second');
    @NgModule({
      providers: [
        { provide: plugins, multi: true, useValue: 'real' },
      ],
    })
    class PluginsModule {}
    @NgModule({
      providers: [
        { provide: languages, multi: true, useValue: 'en' },
      ],
    })
    class LanguagesModule {}

    TestBed.configureTestingModule(
      MockBuilder()
        .mock(PluginsModule)
        .provide({
          provide: first,
          useFactory: () => inject(plugins),
        })
        .build(),
    );
    TestBed.configureTestingModule(
      MockBuilder()
        .mock(LanguagesModule)
        .provide({
          provide: second,
          useFactory: () => inject(languages),
        })
        .build(),
    );

    const pluginList = TestBed.inject(first);
    const languageList = TestBed.inject(second);
    expect(pluginList).toEqual([]);
    expect(languageList).toEqual([]);
    expect(pluginList).not.toBe(languageList);
    expect(TestBed.inject(plugins)).toBe(pluginList);
    expect(TestBed.inject(languages)).toBe(languageList);
  });
});
