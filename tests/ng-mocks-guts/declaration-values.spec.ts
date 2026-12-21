import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'value-page',
  ['standalone' as never]: false,
  template: '',
})
class PageComponent {}

// View Engine can copy plain objects while compiling value providers.
class Options {
  public page = PageComponent;
}

const OPTIONS = new InjectionToken<Options>('page options');
const source = new Options();

@Component({
  selector: 'value-host',
  ['standalone' as never]: false,
  template: '',
  viewProviders: [{ provide: OPTIONS, useValue: source }],
})
class HostComponent {}

@NgModule({
  declarations: [HostComponent, PageComponent],
  exports: [HostComponent, PageComponent],
})
class PageViewsModule {}

/**
 * A kept value could reference a different component class from the one selected for the fixture.
 * The tests follow components through sibling modules, page lists and local or view providers.
 * They distinguish an explicit or retained declaration from a cached mock or a provider token.
 */
describe('ng-mocks-guts:declaration values', () => {
  afterEach(() => ngMocks.globalWipe(OPTIONS));

  it('uses an explicitly requested fixture component in a sibling value provider', () => {
    @NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
    class ExplicitPageOptionsModule {}

    ngMocks.globalKeep(OPTIONS);
    TestBed.configureTestingModule(
      MockBuilder().mock(PageComponent).build(),
    );
    MockRender('');
    const page = MockComponent(PageComponent);
    expect(page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    const settings = MockModule(ExplicitPageOptionsModule);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [page],
      imports: [settings],
    });
    expect(ngMocks.get(OPTIONS).page).toBe(page);
    expect(source.page).toBe(PageComponent);
  });

  it('retains the explicit fixture selection after the declaring module requests it again', () => {
    @NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
    class SettingsModule {}

    ngMocks.globalKeep(OPTIONS);
    TestBed.configureTestingModule(
      MockBuilder().mock(PageComponent).build(),
    );
    MockRender('');
    const page = MockComponent(PageComponent);
    const views = MockModule(PageViewsModule);
    const settings = MockModule(SettingsModule);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [views, settings] });
    expect(getMockedNgDefOf(PageComponent, 'c')).toBe(page);
    expect(ngMocks.get(OPTIONS).page).toBe(page);
    expect(source.page).toBe(PageComponent);
  });

  it('retains a direct component selection when its declaring module is also mocked', () => {
    @NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
    class DirectSettingsModule {}

    ngMocks.globalKeep(OPTIONS);
    const page = MockComponent(PageComponent);
    const views = MockModule(PageViewsModule);
    const settings = MockModule(DirectSettingsModule);

    TestBed.configureTestingModule({ imports: [views, settings] });
    expect(getMockedNgDefOf(PageComponent, 'c')).toBe(page);
    expect(ngMocks.get(OPTIONS).page).toBe(page);
    expect(source.page).toBe(PageComponent);
  });

  it('uses an explicit sibling component alongside a direct module mock', () => {
    @NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
    class SiblingOptionsModule {}

    ngMocks.globalKeep(OPTIONS);
    const page = MockComponent(PageComponent);
    TestBed.configureTestingModule({
      declarations: [page],
      imports: [MockModule(SiblingOptionsModule)],
    });
    expect(ngMocks.get(OPTIONS).page).toBe(page);
    expect(source.page).toBe(PageComponent);
  });

  it('selects a new explicit sibling after first using the settings alone', () => {
    @NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
    class CachedPageOptionsModule {}

    ngMocks.globalKeep(OPTIONS);
    const original = MockModule(CachedPageOptionsModule);
    expect(MockModule(CachedPageOptionsModule)).toBe(original);
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(OPTIONS)).toBe(source);
    TestBed.resetTestingModule();

    const page = MockComponent(PageComponent);
    const current = MockModule(CachedPageOptionsModule);
    expect(MockModule(CachedPageOptionsModule)).toBe(current);
    TestBed.configureTestingModule({
      declarations: [page],
      imports: [current],
    });
    expect(ngMocks.get(OPTIONS).page).toBe(page);
    expect(source.page).toBe(PageComponent);
  });

  it('uses both sibling declarations from a page list without replacing its source', () => {
    const pages = [PageComponent, HostComponent];
    const token = new InjectionToken<typeof pages>('pages');
    @NgModule({ providers: [{ provide: token, useValue: pages }] })
    class ExplicitPageListModule {}

    ngMocks.globalKeep(token);
    try {
      const page = MockComponent(PageComponent);
      const host = MockComponent(HostComponent);
      const current = MockModule(ExplicitPageListModule);
      expect(MockModule(ExplicitPageListModule)).toBe(current);
      TestBed.configureTestingModule({
        declarations: [page, host],
        imports: [current],
      });
      const actual = ngMocks.get(token);
      expect(actual[0]).toBe(page);
      expect(actual[1]).toBe(host);
      expect(pages[0]).toBe(PageComponent);
      expect(pages[1]).toBe(HostComponent);
    } finally {
      ngMocks.globalWipe(token);
    }
  });

  it('reuses the module that supplies both references in a page list', () => {
    const pages = [PageComponent, HostComponent];
    const token = new InjectionToken<typeof pages>('pages');
    @NgModule({
      imports: [PageViewsModule],
      providers: [{ provide: token, useValue: pages }],
    })
    class ImportedPageListModule {}

    ngMocks.globalKeep(token);
    try {
      const current = MockModule(ImportedPageListModule);
      expect(MockModule(ImportedPageListModule)).toBe(current);
      TestBed.configureTestingModule({ imports: [current] });
      const actual = ngMocks.get(token);
      expect(actual[0]).toBe(getMockedNgDefOf(PageComponent, 'c'));
      expect(actual[1]).toBe(getMockedNgDefOf(HostComponent, 'c'));
      expect(pages[0]).toBe(PageComponent);
      expect(pages[1]).toBe(HostComponent);
    } finally {
      ngMocks.globalWipe(token);
    }
  });

  it('does not select a declaration from a provider token', () => {
    const recipe = { provide: OPTIONS, useValue: source };
    const other = { provide: PageComponent, useClass: PageComponent };
    TestBed.configureTestingModule(
      ngMocks.guts(OPTIONS, [recipe, other]),
    );
    expect(ngMocks.get(OPTIONS)).toBe(source);
    expect(source.page).toBe(PageComponent);
  });

  it('mocks dependencies of a page referenced from an earlier kept module', () => {
    @Injectable()
    class LocalService {
      public read(): string {
        return 'real';
      }
    }

    @Component({
      selector: 'value-local-page',
      ['standalone' as never]: false,
      template: '',
      providers: [LocalService],
    })
    class LocalPageComponent {}

    @NgModule({
      providers: [
        { provide: OPTIONS, useValue: { page: LocalPageComponent } },
      ],
    })
    class KeptPageSettingsModule {}

    @NgModule({
      declarations: [LocalPageComponent],
      exports: [LocalPageComponent],
    })
    class LocalPagesModule {}

    @NgModule({
      imports: [KeptPageSettingsModule, LocalPagesModule],
      exports: [LocalPagesModule],
    })
    class LocalPagesRootModule {}

    ngMocks.globalKeep(KeptPageSettingsModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(LocalPagesRootModule)],
      });
      const el = MockRender(LocalPageComponent).point;
      expect(ngMocks.get(OPTIONS).page).toBe(
        getMockedNgDefOf(LocalPageComponent, 'c'),
      );
      expect(el.injector.get(LocalService).read()).toBeUndefined();
    } finally {
      ngMocks.globalWipe(KeptPageSettingsModule);
    }
  });

  it('uses the later declaration in a kept view value from an unpacked module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(OPTIONS, PageViewsModule),
    );
    const actual =
      MockRender(HostComponent).point.injector.get(OPTIONS);
    const selected = getMockedNgDefOf(PageComponent, 'c');
    expect(selected).not.toBe(PageComponent);
    expect(actual.page).toBe(selected);
    expect(source.page).toBe(PageComponent);
  });

  it('uses the later declaration in a kept view value from a mocked module', () => {
    ngMocks.globalKeep(OPTIONS);
    TestBed.configureTestingModule({
      imports: [MockModule(PageViewsModule)],
    });
    const actual =
      MockRender(HostComponent).point.injector.get(OPTIONS);
    const selected = getMockedNgDefOf(PageComponent, 'c');
    expect(selected).not.toBe(PageComponent);
    expect(actual.page).toBe(selected);
    expect(source.page).toBe(PageComponent);
  });

  it('uses the retained import when a newer mock is in the cache', () => {
    @NgModule({
      declarations: [PageComponent],
      exports: [PageComponent],
    })
    class RetainedValuePageModule {}

    const retained = MockModule(RetainedValuePageModule);
    const originalMock = MockComponent(PageComponent);
    ngMocks.globalKeep(OPTIONS);
    expect(MockComponent(PageComponent)).not.toBe(originalMock);

    @NgModule({
      declarations: [HostComponent],
      imports: [retained],
      exports: [HostComponent],
    })
    class RetainedValueHostModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(RetainedValueHostModule)],
    });
    const actual =
      MockRender(HostComponent).point.injector.get(OPTIONS);
    expect(actual.page).toBe(originalMock);
    expect(source.page).toBe(PageComponent);
  });

  it('uses a page from an import in a kept value of a component provider', () => {
    @Component({
      selector: 'value-import-host',
      ['standalone' as never]: false,
      template: '',
      providers: [{ provide: OPTIONS, useValue: source }],
    })
    class ImportHostComponent {}

    @NgModule({
      declarations: [PageComponent],
      exports: [PageComponent],
    })
    class ValuePageModule {}

    @NgModule({
      declarations: [ImportHostComponent],
      imports: [ValuePageModule],
      exports: [ImportHostComponent],
    })
    class ValueHostModule {}

    ngMocks.globalKeep(OPTIONS);
    TestBed.configureTestingModule({
      imports: [MockModule(ValueHostModule)],
    });
    const actual = MockRender(ImportHostComponent).point.injector.get(
      OPTIONS,
    );
    const selected = getMockedNgDefOf(PageComponent, 'c');
    expect(selected).not.toBe(PageComponent);
    expect(actual.page).toBe(selected);
    expect(source.page).toBe(PageComponent);
  });
});
