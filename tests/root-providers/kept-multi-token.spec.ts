import {
  Component,
  Directive,
  Inject,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const SCOPES = new InjectionToken<string[]>('scopes');
const LANGUAGES = new InjectionToken<string[]>('languages');
const LOADER = new InjectionToken<string[] | null>('loader');

@Injectable()
class TranslationService {
  public readonly scopes = inject(SCOPES, { optional: true });

  public constructor(
    @Optional()
    @Inject(LANGUAGES)
    public readonly languages: string[] | null,
  ) {}
}

@Directive({ selector: '[translations]', standalone: true })
class Translations {
  public readonly scopes = inject(SCOPES, { optional: true });

  public constructor(
    @Optional()
    @Inject(LANGUAGES)
    public readonly languages: string[] | null,
  ) {}
}

@NgModule({ imports: [Translations], exports: [Translations] })
class TranslationModule {}

@Component({
  selector: 'kept-translations',
  standalone: false,
  template: '<div translations></div>',
})
class Page {}

@NgModule({
  imports: [TranslationModule],
  declarations: [Page],
  providers: [
    { provide: SCOPES, multi: true, useValue: 'admin' },
    { provide: LANGUAGES, multi: true, useValue: 'en' },
  ],
})
class PageModule {}

/**
 * A real library module can treat an empty array differently from an absent optional provider.
 * Its directives, services and factories retain Angular's fallback unless the test replaces the recipe.
 * See the Transloco integration in tests-e2e/src/transloco/test.spec.ts.
 */
describe('MockBuilder:kept module multi tokens', () => {
  it('preserves the optional dependencies of a service from a kept module', async () => {
    @NgModule({ providers: [TranslationService] })
    class ServiceModule {}

    await MockBuilder(
      [Page, TranslationModule, ServiceModule],
      PageModule,
    );

    const service = ngMocks.get(TranslationService);
    expect(service.languages).toBeNull();
    expect(service.scopes).toBeNull();
  });

  it('preserves the optional lookup of a factory from a kept module', async () => {
    @NgModule({
      providers: [
        {
          provide: LOADER,
          useFactory: () => inject(SCOPES, { optional: true }),
        },
      ],
    })
    class LoaderModule {}

    await MockBuilder(
      [Page, TranslationModule, LoaderModule],
      PageModule,
    );

    expect(ngMocks.get(LOADER)).toBeNull();
  });

  it('keeps the module policy when a component requests the service first', async () => {
    @NgModule({ providers: [TranslationService] })
    class ComponentServiceModule {}

    @Component({
      selector: 'kept-translations-host',
      standalone: true,
      template: '',
    })
    class Host {
      public readonly service = inject(TranslationService);
    }

    await MockBuilder(Host)
      .keep(ComponentServiceModule)
      .mock(PageModule);
    const service = MockRender(Host).point.componentInstance.service;
    expect(service.languages).toBeNull();
    expect(service.scopes).toBeNull();
  });

  it('uses the supplied factory in place of a kept module recipe', async () => {
    @NgModule({
      providers: [{ provide: LOADER, useValue: ['original'] }],
    })
    class DefaultsModule {}

    await MockBuilder(
      [Page, TranslationModule, DefaultsModule],
      PageModule,
    ).provide({
      provide: LOADER,
      useFactory: () => inject(SCOPES, { optional: true }),
    });

    expect(ngMocks.get(LOADER)).toEqual([]);
  });

  it('retains the optional fallback for a service supplied by a kept configured module', async () => {
    @NgModule({})
    class ConfiguredModule {}

    const configured = {
      ngModule: ConfiguredModule,
      providers: [TranslationService],
    };
    await MockBuilder(
      [Page, TranslationModule, configured],
      PageModule,
    );

    const service = ngMocks.get(TranslationService);
    expect(service.languages).toBeNull();
    expect(service.scopes).toBeNull();
  });

  it('preserves the fallback for a class recipe in a kept configured module', async () => {
    @NgModule({})
    class ConfiguredClassModule {}

    const configured = {
      ngModule: ConfiguredClassModule,
      providers: [
        { provide: TranslationService, useClass: TranslationService },
      ],
    };
    await MockBuilder(
      [Page, TranslationModule, configured],
      PageModule,
    );

    const service = ngMocks.get(TranslationService);
    expect(service.languages).toBeNull();
    expect(service.scopes).toBeNull();
  });

  it('resolves both kinds of dependency when the builder supplies the same service class', async () => {
    @NgModule({ providers: [TranslationService] })
    class LibraryModule {}

    await MockBuilder(LibraryModule, PageModule).provide(
      TranslationService,
    );

    const service = ngMocks.get(TranslationService);
    expect(service.languages).toEqual([]);
    expect(service.scopes).toEqual([]);
  });

  it('keeps the directive fallback after a test factory requests the multi token', async () => {
    await MockBuilder([Page, TranslationModule], PageModule).provide({
      provide: LOADER,
      useFactory: () => inject(SCOPES, { optional: true }),
    });

    const scopes = ngMocks.get(LOADER);
    expect(scopes).toEqual([]);
    const fixture = TestBed.createComponent(Page);
    fixture.detectChanges();
    const directive = ngMocks.findInstance(fixture, Translations);
    expect(directive.scopes).toBeNull();
    expect(scopes).toBe(ngMocks.get(SCOPES));
  });

  it('keeps the directive fallback when a test factory declares its dependencies', async () => {
    await MockBuilder([Page, TranslationModule], PageModule).provide({
      provide: LOADER,
      deps: [[new Optional(), SCOPES]],
      useFactory: (scopes: string[] | null) => scopes,
    });

    const scopes = ngMocks.get(LOADER);
    expect(scopes).toEqual([]);
    const fixture = TestBed.createComponent(Page);
    fixture.detectChanges();
    const directive = ngMocks.findInstance(fixture, Translations);
    expect(directive.scopes).toBeNull();
    expect(scopes).toBe(ngMocks.get(SCOPES));
  });

  it('uses a bare service class registered by TestBed in place of a kept value', async () => {
    @NgModule({
      providers: [{ provide: TranslationService, useValue: {} }],
    })
    class ValueModule {}

    await MockBuilder(
      [Page, TranslationModule, ValueModule],
      PageModule,
    );
    TestBed.configureTestingModule({
      providers: [TranslationService],
    });

    expect(ngMocks.get(TranslationService).scopes).toEqual([]);
  });

  it('resolves dependencies of a TestBed factory override', async () => {
    @NgModule({
      providers: [{ provide: LOADER, useValue: ['original'] }],
    })
    class SettingsModule {}

    await MockBuilder(
      [Page, TranslationModule, SettingsModule],
      PageModule,
    ).beforeCompileComponents(testBed =>
      testBed.overrideProvider(LOADER, {
        useFactory: () => inject(SCOPES, { optional: true }),
      }),
    );

    expect(ngMocks.get(LOADER)).toEqual([]);
  });

  it('uses the factory registered by TestBed after the kept module', async () => {
    @NgModule({
      providers: [
        { provide: LOADER, useFactory: () => ['original'] },
      ],
    })
    class OriginalModule {}

    await MockBuilder(
      [Page, TranslationModule, OriginalModule],
      PageModule,
    );
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LOADER,
          useFactory: () => inject(SCOPES, { optional: true }),
        },
      ],
    });

    expect(ngMocks.get(LOADER)).toEqual([]);
  });

  it('leaves optional registrations from the mocked parent absent', async () => {
    await MockBuilder([Page, TranslationModule], PageModule);

    const fixture = MockRender(Page);
    const directive = ngMocks.findInstance(fixture, Translations);
    expect(directive.languages).toBeNull();
    expect(directive.scopes).toBeNull();
  });

  it('uses explicit providers alongside a kept import', async () => {
    await MockBuilder([Page, TranslationModule], PageModule)
      .provide({ provide: SCOPES, useValue: 'test', multi: true })
      .provide({ provide: LANGUAGES, useValue: 'fr', multi: true });

    const directive = ngMocks.findInstance(
      MockRender(Page),
      Translations,
    );
    expect(directive.languages).toEqual(['fr']);
    expect(directive.scopes).toEqual(['test']);
  });
});
