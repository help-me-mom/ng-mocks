import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockComponent,
  MockModule,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'explicit-module-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'real child',
})
class ChildComponent {}

@Component({
  selector: 'explicit-module-entry',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'real entry',
})
class EntryComponent {}

@NgModule({
  declarations: [ChildComponent, EntryComponent],
  exports: [ChildComponent, EntryComponent],
  ['entryComponents' as never /* Legacy entry-component metadata. */]:
    [EntryComponent],
})
class DependencyModule {}

@Component({
  selector: 'explicit-module-declaration-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<explicit-module-child></explicit-module-child>',
})
class HostComponent {}

@NgModule({
  imports: [DependencyModule],
  declarations: [HostComponent],
})
class HostModule {}

describe('MockModule:explicit declarations', () => {
  const ROUTE = new InjectionToken<{
    component: typeof ChildComponent;
  }>('route');

  afterEach(() => {
    ngMocks.globalWipe(ChildComponent);
    ngMocks.globalWipe(EntryComponent);
    ngMocks.globalWipe(ROUTE);
  });

  it('uses the schema added to an empty list for new declarations', async () => {
    const schemas: Array<typeof CUSTOM_ELEMENTS_SCHEMA> = [];
    @NgModule({ schemas })
    class MutableSchemasModule {}

    const original = MockModule(MutableSchemasModule);
    expect(MockModule(MutableSchemasModule)).toBe(original);
    schemas.push(CUSTOM_ELEMENTS_SCHEMA);
    const current = MockModule(MutableSchemasModule);
    expect(current).not.toBe(original);
    expect(MockModule(MutableSchemasModule)).toBe(current);

    // The host can render the custom element without importing ChildComponent.
    await TestBed.configureTestingModule({ imports: [current] })
      .overrideModule(current, {
        add: { declarations: [HostComponent] },
      })
      .compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(
      ngMocks.find(fixture, 'explicit-module-child'),
    ).toBeDefined();
  });

  it('uses the current private declaration after a list entry changes', async () => {
    const declarations = [ChildComponent];
    @NgModule({ declarations })
    class MutableDeclarationsModule {}

    const original = MockModule(MutableDeclarationsModule);
    expect(MockModule(MutableDeclarationsModule)).toBe(original);
    declarations[0] = EntryComponent;
    const current = MockModule(MutableDeclarationsModule);
    expect(MockModule(MutableDeclarationsModule)).toBe(current);

    // Keep the host inside the module so it can see the private declaration.
    await TestBed.configureTestingModule({ imports: [current] })
      .overrideModule(current, {
        add: { declarations: [HostComponent] },
      })
      .overrideComponent(HostComponent, {
        set: {
          template: '<explicit-module-entry></explicit-module-entry>',
        },
      })
      .compileComponents();
    const entry = TestBed.createComponent(HostComponent);
    entry.detectChanges();
    expect(ngMocks.find(entry, EntryComponent)).toBeDefined();

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({ imports: [original] })
      .overrideModule(original, {
        add: { declarations: [HostComponent] },
      })
      .compileComponents();
    const child = TestBed.createComponent(HostComponent);
    child.detectChanges();
    expect(ngMocks.find(child, ChildComponent)).toBeDefined();
  });

  it('remaps a kept route after its component changes in place', () => {
    ngMocks.globalKeep(ROUTE);
    const route = { component: ChildComponent };
    @NgModule({
      declarations: [ChildComponent, EntryComponent],
      providers: [{ provide: ROUTE, useValue: route }],
    })
    class MutableRouteModule {}

    const original = MockModule(MutableRouteModule);
    expect(MockModule(MutableRouteModule)).toBe(original);
    route.component = EntryComponent;
    const current = MockModule(MutableRouteModule);
    expect(MockModule(MutableRouteModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(ROUTE).component).toBe(
      getMockedNgDefOf(EntryComponent, 'c'),
    );
    expect(route.component).toBe(EntryComponent);

    // The original module still owns the route it remapped during the first build.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(ROUTE).component).toBe(
      getMockedNgDefOf(ChildComponent, 'c'),
    );
  });

  it('updates a cached parent when an imported provider replaces its route', () => {
    ngMocks.globalKeep(ROUTE);
    const recipe = {
      provide: ROUTE,
      useValue: { component: ChildComponent },
    };
    @NgModule({ imports: [DependencyModule], providers: [recipe] })
    class ImportedRouteModule {}
    @NgModule({ imports: [ImportedRouteModule] })
    class RouteParentModule {}

    // The parent must inherit the dependencies of an already cached import.
    const imported = MockModule(ImportedRouteModule);
    const original = MockModule(RouteParentModule);
    expect(MockModule(ImportedRouteModule)).toBe(imported);
    recipe.useValue = { component: EntryComponent };
    const current = MockModule(RouteParentModule);
    expect(MockModule(RouteParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(ROUTE).component).toBe(
      getMockedNgDefOf(EntryComponent, 'c'),
    );
    expect(recipe.useValue.component).toBe(EntryComponent);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(ROUTE).component).toBe(
      getMockedNgDefOf(ChildComponent, 'c'),
    );
  });

  it('uses the retained component in a kept route after the cache changes', () => {
    const retained = MockModule(DependencyModule);
    const child = MockComponent(ChildComponent);
    ngMocks.globalKeep(ROUTE);
    // The parent imports the earlier class, even with a newer cached mock.
    expect(MockComponent(ChildComponent)).not.toBe(child);
    const route = { component: ChildComponent };
    @NgModule({
      imports: [retained],
      exports: [ChildComponent],
      providers: [
        ChildComponent,
        { provide: ROUTE, useValue: route },
      ],
    })
    class ParentModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    const render = MockRenderFactory(
      '<explicit-module-child></explicit-module-child>',
    );
    render.configureTestBed();

    expect(ngMocks.get(ROUTE).component).toBe(child);
    expect(route.component).toBe(ChildComponent);
    expect(
      isMockOf(ngMocks.get(ChildComponent), ChildComponent),
    ).toBe(true);
    const fixture = render();
    const element = ngMocks.find(fixture, ChildComponent);
    expect(element.providerTokens).toContain(child);
  });

  it('uses current keep and exclude choices after caching the module graph', async () => {
    const module = MockModule(DependencyModule);
    const entry = MockComponent(EntryComponent);
    ngMocks.globalKeep(ChildComponent);
    ngMocks.globalExclude(EntryComponent);
    await TestBed.configureTestingModule({
      imports: [HostModule, module],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('real child');
    expect(getMockedNgDefOf(DependencyModule, 'm')).toBe(module);
    expect(() => getMockedNgDefOf(EntryComponent, 'c')).toThrow(
      new Error(`There is no mock for ${EntryComponent.name}`),
    );

    TestBed.resetTestingModule();
    ngMocks.globalWipe(ChildComponent);
    ngMocks.globalWipe(EntryComponent);
    // A native-only configuration must see the module's original mock metadata,
    // without depending on another mixed configuration to repair its cache.
    await TestBed.configureTestingModule({ imports: [module] })
      .overrideModule(module, {
        add: { declarations: [HostComponent] },
      })
      .overrideComponent(HostComponent, {
        set: {
          template:
            '<explicit-module-child></explicit-module-child><explicit-module-entry></explicit-module-entry>',
        },
      })
      .compileComponents();
    const restored = TestBed.createComponent(HostComponent);
    restored.detectChanges();

    expect(
      isMockOf(
        ngMocks.findInstance(restored, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(restored)).toBe('');
    const restoredEntry = ngMocks.find(restored, EntryComponent);
    expect(
      isMockOf(restoredEntry.componentInstance, EntryComponent),
    ).toBe(true);
    expect(restoredEntry.providerTokens).toContain(entry);
  });

  it('retains the supplied module graph including an unused entry component', async () => {
    const module = MockModule(DependencyModule);
    const child = MockComponent(ChildComponent);
    const entry = MockComponent(EntryComponent);
    await TestBed.configureTestingModule({
      imports: [HostModule, module],
    }).compileComponents();
    expect(getMockedNgDefOf(ChildComponent, 'c')).toBe(child);
    expect(getMockedNgDefOf(EntryComponent, 'c')).toBe(entry);
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const element = ngMocks.find(fixture, ChildComponent);

    expect(element.providerTokens).toContain(child);
    expect(ngMocks.formatText(fixture)).toBe('');

    const entryFixture = TestBed.createComponent(entry);
    entryFixture.detectChanges();

    expect(entryFixture.debugElement.providerTokens).toContain(entry);
    expect(ngMocks.formatText(entryFixture)).toBe('');
  });
});
