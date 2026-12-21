import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'label', ['standalone' as never]: false })
class TargetPipe implements PipeTransform {
  public transform(value: string) {
    return 'original ' + value;
  }
}

@Pipe({ name: 'label', ['standalone' as never]: false })
class FakePipe implements PipeTransform {
  public transform(value: string) {
    return 'replacement ' + value;
  }
}

@Injectable()
class PipeService {}

@NgModule({ declarations: [TargetPipe], exports: [TargetPipe] })
class TargetModule {}

@NgModule({
  declarations: [FakePipe],
  exports: [FakePipe],
  providers: [PipeService],
})
class FakeModule {}

@NgModule({
  imports: [TargetModule, FakeModule],
  exports: [TargetModule],
})
class ParentModule {}

/**
 * Declaring a replacement again in the source module could lose its
 * private template dependencies or give it two declaring modules.
 * These cases follow imports, re-exports and TestBed overrides to the owner.
 * They check template scope, schemas, mock choices and provider order.
 */
describe('ng-mocks-global-replace:classic owner', () => {
  it('uses the owner added to an earlier module replacement by TestBed', async () => {
    @NgModule({})
    class InitialModule {}
    @NgModule({ providers: [PipeService] })
    class SelectedModule {}
    @NgModule({
      imports: [InitialModule, TargetModule],
      exports: [TargetModule],
    })
    class OverriddenModule {}
    TestBed.overrideModule(SelectedModule, {
      add: { declarations: [FakePipe] },
    });
    await MockBuilder(OverriddenModule)
      .replace(InitialModule, SelectedModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('finds the owner through a module replacement with exports only', async () => {
    @NgModule({})
    class OriginalBarrelModule {}
    @NgModule({ exports: [FakeModule] })
    class ReplacementBarrelModule {}
    @NgModule({
      imports: [TargetModule, OriginalBarrelModule],
      exports: [TargetModule],
    })
    class BarrelAppModule {}
    await MockBuilder(BarrelAppModule)
      .replace(OriginalBarrelModule, ReplacementBarrelModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('renders a replacement when the owner imports a module with exports only', async () => {
    @Component({
      selector: 'section-title',
      ['standalone' as never]: false,
      template: 'source',
    })
    class SectionComponent {}
    @Component({
      selector: 'section-title',
      ['standalone' as never]: false,
      template: '{{ "title" | label }}',
    })
    class SectionReplacementComponent {}
    @NgModule({
      declarations: [SectionComponent, TargetPipe],
      exports: [SectionComponent, TargetPipe],
    })
    class SectionModule {}
    @NgModule({ exports: [SectionModule] })
    class SectionsModule {}
    @NgModule({
      imports: [SectionsModule],
      declarations: [SectionReplacementComponent],
      exports: [SectionReplacementComponent],
    })
    class SectionOwnerModule {}
    await MockBuilder(SectionOwnerModule).replace(
      SectionComponent,
      SectionReplacementComponent,
    );
    expect(
      ngMocks.formatText(
        MockRender('<section-title></section-title>'),
      ),
    ).toBe('original title');
  });

  it('keeps a private pipe in an earlier replacement module', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @NgModule({
      declarations: [TargetPipe],
      exports: [TargetPipe],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class PrivateFirstLabelModule {}
    @NgModule({
      declarations: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class PrivateFirstLabelOwnerModule {}
    @NgModule({
      imports: [
        PrivateFirstLabelOwnerModule,
        PrivateFirstLabelModule,
      ],
      exports: [PrivateFirstLabelModule],
    })
    class PrivateFirstLabelAppModule {}
    @NgModule({})
    class PrivateFirstOriginalModule {}
    @NgModule({
      imports: [PrivateFirstOriginalModule, PrivateFirstLabelModule],
      exports: [PrivateFirstLabelModule],
    })
    class PrivateFirstFeatureModule {}
    TestBed.configureTestingModule({
      imports: [PrivateFirstLabelAppModule],
    });
    expect(ngMocks.get(plugins)).toEqual(['replacement', 'source']);
    TestBed.resetTestingModule();
    await MockBuilder(PrivateFirstFeatureModule)
      .replace(
        PrivateFirstOriginalModule,
        PrivateFirstLabelOwnerModule,
      )
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(plugins)).toEqual(['replacement', 'source']);
  });

  it('uses a nested owner supplied by a module replacement', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @NgModule({
      declarations: [TargetPipe],
      exports: [TargetPipe],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class NestedLabelModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class NestedLabelOwnerModule {}
    @NgModule({
      imports: [NestedLabelOwnerModule],
      exports: [NestedLabelOwnerModule],
    })
    class NestedLabelFeatureModule {}
    @NgModule({
      imports: [NestedLabelModule, NestedLabelFeatureModule],
      exports: [NestedLabelModule],
    })
    class NestedLabelAppModule {}
    @NgModule({})
    class NestedOriginalModule {}
    @NgModule({
      imports: [NestedLabelModule, NestedOriginalModule],
      exports: [NestedLabelModule],
    })
    class NestedFeatureModule {}
    TestBed.configureTestingModule({
      imports: [NestedLabelAppModule],
    });
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
    TestBed.resetTestingModule();
    await MockBuilder(NestedFeatureModule)
      .replace(NestedOriginalModule, NestedLabelFeatureModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
  });

  it('reuses an earlier module replacement without declaring its pipe again', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @NgModule({
      declarations: [TargetPipe],
      exports: [TargetPipe],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class FirstLabelModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class FirstLabelOwnerModule {}
    @NgModule({
      imports: [FirstLabelOwnerModule, FirstLabelModule],
      exports: [FirstLabelModule],
    })
    class FirstLabelAppModule {}
    @NgModule({})
    class FirstOriginalModule {}
    @NgModule({
      imports: [FirstOriginalModule, FirstLabelModule],
      exports: [FirstLabelModule],
    })
    class FirstFeatureModule {}
    TestBed.configureTestingModule({
      imports: [FirstLabelAppModule],
    });
    expect(ngMocks.get(plugins)).toEqual(['replacement', 'source']);
    TestBed.resetTestingModule();
    await MockBuilder(FirstFeatureModule)
      .replace(FirstOriginalModule, FirstLabelOwnerModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(plugins)).toEqual(['replacement', 'source']);
  });

  it('keeps the original registration order for a pipe owned by a module replacement', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @NgModule({
      declarations: [TargetPipe],
      exports: [TargetPipe],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class SelectedLabelModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class SelectedLabelOwnerModule {}
    @NgModule({
      imports: [SelectedLabelModule, SelectedLabelOwnerModule],
      exports: [SelectedLabelModule],
    })
    class SelectedLabelAppModule {}
    @NgModule({})
    class OriginalFeatureModule {}
    @NgModule({
      imports: [SelectedLabelModule, OriginalFeatureModule],
      exports: [SelectedLabelModule],
    })
    class SelectedFeatureModule {}
    TestBed.configureTestingModule({
      imports: [SelectedLabelAppModule],
    });
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
    TestBed.resetTestingModule();
    await MockBuilder(SelectedFeatureModule)
      .replace(OriginalFeatureModule, SelectedLabelOwnerModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
  });

  it('keeps the original registration order for two pipes from one sibling', async () => {
    @Pipe({ name: 'suffix', ['standalone' as never]: false })
    class SuffixSource implements PipeTransform {
      public transform(value: string) {
        return value;
      }
    }
    @Pipe({ name: 'suffix', ['standalone' as never]: false })
    class SuffixReplacement implements PipeTransform {
      public transform(value: string) {
        return value + '!';
      }
    }
    const plugins = new InjectionToken<string[]>('plugins');
    @NgModule({
      declarations: [TargetPipe, SuffixSource],
      exports: [TargetPipe, SuffixSource],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class DualLabelModule {}
    @NgModule({
      declarations: [FakePipe, SuffixReplacement],
      exports: [FakePipe, SuffixReplacement],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class DualLabelOwnerModule {}
    @NgModule({
      imports: [DualLabelModule, DualLabelOwnerModule],
      exports: [DualLabelModule],
    })
    class DualLabelAppModule {}
    TestBed.configureTestingModule({ imports: [DualLabelAppModule] });
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
    TestBed.resetTestingModule();
    await MockBuilder(DualLabelAppModule)
      .replace(TargetPipe, FakePipe)
      .replace(SuffixSource, SuffixReplacement);
    expect(
      ngMocks.formatText(
        MockRender('{{ "label" | label | suffix }}'),
      ),
    ).toBe('replacement label!');
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
  });

  it('keeps the original registration order for a pipe owned by a sibling', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @NgModule({
      declarations: [TargetPipe],
      exports: [TargetPipe],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class LabelModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class LabelOwnerModule {}
    @NgModule({
      imports: [LabelModule, LabelOwnerModule],
      exports: [LabelModule],
    })
    class LabelAppModule {}
    TestBed.configureTestingModule({ imports: [LabelAppModule] });
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
    TestBed.resetTestingModule();
    await MockBuilder(LabelAppModule).replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
  });

  it('lets an owner page render a source host that uses the replacement', async () => {
    @Component({
      selector: 'page-item',
      ['standalone' as never]: false,
      template: 'source',
    })
    class PageItemComponent {}
    @Component({
      selector: 'page-item',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class PageItemReplacementComponent {
      public pageItemReplacementComponentClassicOwner() {}
    }
    @Component({
      selector: 'source-list',
      ['standalone' as never]: false,
      template: '<page-item></page-item>',
    })
    class SourceListComponent {}
    @Component({
      selector: 'list-page',
      ['standalone' as never]: false,
      template: '<source-list></source-list>',
    })
    class ListPageComponent {}
    @NgModule({
      declarations: [PageItemComponent, SourceListComponent],
      exports: [PageItemComponent, SourceListComponent],
    })
    class ListModule {}
    @NgModule({
      imports: [ListModule],
      declarations: [PageItemReplacementComponent, ListPageComponent],
      exports: [ListPageComponent],
    })
    class ListPageModule {}
    await MockBuilder(ListPageModule).replace(
      PageItemComponent,
      PageItemReplacementComponent,
    );
    expect(ngMocks.formatText(MockRender(ListPageComponent))).toBe(
      'replacement',
    );
  });

  it('shares a dependency between two replacement owners', async () => {
    @Component({
      selector: 'primary-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class PrimaryComponent {}
    @Component({
      selector: 'primary-row',
      ['standalone' as never]: false,
      template: '{{ "primary" | label }}',
    })
    class PrimaryReplacementComponent {}
    @Component({
      selector: 'secondary-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class SecondaryComponent {}
    @Component({
      selector: 'secondary-row',
      ['standalone' as never]: false,
      template: '{{ "secondary" | label }}',
    })
    class SecondaryReplacementComponent {}
    @NgModule({
      declarations: [PrimaryComponent],
      exports: [PrimaryComponent],
    })
    class PrimaryModule {}
    @NgModule({
      declarations: [SecondaryComponent],
      exports: [SecondaryComponent],
    })
    class SecondaryModule {}
    @NgModule({
      imports: [PrimaryModule, FakeModule],
      declarations: [PrimaryReplacementComponent],
      exports: [PrimaryReplacementComponent],
    })
    class PrimaryOwnerModule {}
    @NgModule({
      imports: [SecondaryModule, FakeModule],
      declarations: [SecondaryReplacementComponent],
      exports: [SecondaryReplacementComponent],
    })
    class SecondaryOwnerModule {}
    @NgModule({
      imports: [PrimaryOwnerModule, SecondaryOwnerModule],
      exports: [PrimaryOwnerModule, SecondaryOwnerModule],
    })
    class RowsModule {}
    await MockBuilder(RowsModule)
      .replace(PrimaryComponent, PrimaryReplacementComponent)
      .replace(SecondaryComponent, SecondaryReplacementComponent);
    const fixture = MockRender(
      '<primary-row></primary-row><secondary-row></secondary-row>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'primary-row')),
    ).toBe('replacement primary');
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'secondary-row')),
    ).toBe('replacement secondary');
  });

  it('lets a replacement use a component exported alongside the source', async () => {
    @Component({
      selector: 'price-badge',
      ['standalone' as never]: false,
      template: 'USD',
    })
    class PriceBadgeComponent {}
    @Component({
      selector: 'order-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class OrderRowComponent {}
    @Component({
      selector: 'order-row',
      ['standalone' as never]: false,
      template: '<price-badge></price-badge>',
    })
    class OrderReplacementComponent {
      public orderReplacementComponentClassicOwner() {}
    }
    @NgModule({
      declarations: [OrderRowComponent, PriceBadgeComponent],
      exports: [OrderRowComponent, PriceBadgeComponent],
    })
    class OrderModule {}
    @NgModule({
      imports: [OrderModule],
      declarations: [OrderReplacementComponent],
      exports: [OrderReplacementComponent],
    })
    class OrderOwnerModule {}
    await MockBuilder(OrderOwnerModule).exclude(OrderRowComponent);
    expect(
      ngMocks.formatText(MockRender(OrderReplacementComponent)),
    ).toBe('USD');
    TestBed.resetTestingModule();
    await MockBuilder(OrderOwnerModule).replace(
      OrderRowComponent,
      OrderReplacementComponent,
    );
    const fixture = MockRender(OrderReplacementComponent);
    expect(ngMocks.formatText(fixture)).toBe('USD');
    expect(
      ngMocks.findInstance(fixture, PriceBadgeComponent) instanceof
        PriceBadgeComponent,
    ).toBe(true);
  });

  it('uses a previously imported template dependency', async () => {
    @Component({
      selector: 'table-cell',
      ['standalone' as never]: false,
      template: 'original',
    })
    class TableCellComponent {}
    @Component({
      selector: 'table-cell',
      ['standalone' as never]: false,
      template: '{{ "table" | label }}',
    })
    class TableReplacementComponent {}
    @NgModule({
      declarations: [TableCellComponent],
      exports: [TableCellComponent],
    })
    class TableModule {}
    @NgModule({
      imports: [TableModule, FakeModule],
      declarations: [TableReplacementComponent],
      exports: [TableReplacementComponent],
    })
    class TableOwnerModule {}
    @NgModule({
      imports: [FakeModule, TableModule, TableOwnerModule],
      exports: [TableOwnerModule],
    })
    class TableAppModule {}
    await MockBuilder(TableAppModule).replace(
      TableCellComponent,
      TableReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<table-cell></table-cell>')),
    ).toBe('replacement table');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('keeps an exported pipe and a component replaced by the same module', async () => {
    @Component({
      selector: 'info-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class InfoRowComponent {}
    @Component({
      selector: 'info-row',
      ['standalone' as never]: false,
      template: '{{ "info" | label }}',
    })
    class InfoRowReplacementComponent {}
    @NgModule({
      declarations: [InfoRowComponent, TargetPipe],
      exports: [InfoRowComponent, TargetPipe],
    })
    class InfoRowModule {}
    @NgModule({
      imports: [InfoRowModule],
      declarations: [InfoRowReplacementComponent, FakePipe],
      exports: [InfoRowReplacementComponent],
    })
    class InfoRowOwnerModule {}
    await MockBuilder(InfoRowOwnerModule)
      .replace(InfoRowComponent, InfoRowReplacementComponent)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('<info-row></info-row>')),
    ).toBe('replacement info');
  });

  it('keeps providers on an independent replacement module in their original order', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'plugin-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class PluginRowComponent {}
    @Component({
      selector: 'plugin-row',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class PluginRowReplacementComponent {
      public pluginRowReplacementComponentPluginOwner() {}
    }
    @NgModule({
      declarations: [PluginRowComponent],
      exports: [PluginRowComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class PluginRowModule {}
    @NgModule({
      declarations: [PluginRowReplacementComponent],
      exports: [PluginRowReplacementComponent],
      providers: [
        { provide: plugins, useValue: 'replacement', multi: true },
      ],
    })
    class PluginRowOwnerModule {}
    @NgModule({
      imports: [PluginRowModule, PluginRowOwnerModule],
      exports: [PluginRowModule],
    })
    class PluginAppModule {}
    TestBed.configureTestingModule({ imports: [PluginAppModule] });
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
    TestBed.resetTestingModule();
    await MockBuilder(PluginAppModule).replace(
      PluginRowComponent,
      PluginRowReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<plugin-row></plugin-row>')),
    ).toBe('replacement');
    expect(ngMocks.get(plugins)).toEqual(['source', 'replacement']);
  });

  it('lets a source host render a replacement that uses a public source pipe', async () => {
    @Pipe({ name: 'suffix', ['standalone' as never]: false })
    class SuffixPipe implements PipeTransform {
      public transform(value: string) {
        return value + '!';
      }
    }
    @Component({
      selector: 'status-child',
      ['standalone' as never]: false,
      template: 'source',
    })
    class StatusChildComponent {}
    @Component({
      selector: 'status-child',
      ['standalone' as never]: false,
      template: '{{ "child" | label | suffix }}',
    })
    class StatusReplacementComponent {}
    @Component({
      selector: 'status-host',
      ['standalone' as never]: false,
      template: '{{ "host" | label }}<status-child></status-child>',
    })
    class StatusHostComponent {}
    @NgModule({
      declarations: [
        StatusChildComponent,
        StatusHostComponent,
        TargetPipe,
        SuffixPipe,
      ],
      exports: [
        StatusChildComponent,
        StatusHostComponent,
        SuffixPipe,
      ],
    })
    class StatusHostModule {}
    @NgModule({
      imports: [StatusHostModule],
      declarations: [StatusReplacementComponent, FakePipe],
      exports: [StatusHostComponent],
    })
    class StatusReplacementModule {}
    TestBed.configureTestingModule({ imports: [StatusHostModule] });
    expect(ngMocks.formatText(MockRender(StatusHostComponent))).toBe(
      'original hostsource',
    );
    TestBed.resetTestingModule();
    await MockBuilder(StatusReplacementModule).replace(
      StatusChildComponent,
      StatusReplacementComponent,
    );
    const fixture = MockRender(StatusHostComponent);
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'status-child')),
    ).toBe('replacement child!');
    expect(ngMocks.formatText(fixture)).toBe(
      'original hostreplacement child!',
    );
  });

  it('keeps the private pipes of the owner and the source in separate template scopes', async () => {
    @Component({
      selector: 'detail-child',
      ['standalone' as never]: false,
      template: 'original',
    })
    class DetailChildComponent {}
    @Component({
      selector: 'detail-child',
      ['standalone' as never]: false,
      template: '{{ "child" | label }}',
    })
    class FakeDetailChildComponent {}
    @Component({
      selector: 'source-status',
      ['standalone' as never]: false,
      template: '{{ "status" | label }}',
    })
    class StatusComponent {}
    @NgModule({
      declarations: [
        DetailChildComponent,
        StatusComponent,
        TargetPipe,
      ],
      exports: [DetailChildComponent, StatusComponent],
    })
    class StatusModule {}
    @NgModule({
      imports: [StatusModule],
      declarations: [FakeDetailChildComponent, FakePipe],
      exports: [FakeDetailChildComponent, StatusComponent],
    })
    class StatusOwnerModule {}
    await MockBuilder(StatusOwnerModule).exclude(
      DetailChildComponent,
    );
    const control = MockRender(
      '<source-status></source-status><detail-child></detail-child>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(control, 'source-status')),
    ).toBe('original status');
    expect(
      ngMocks.formatText(ngMocks.find(control, 'detail-child')),
    ).toBe('replacement child');
    TestBed.resetTestingModule();
    await MockBuilder(StatusOwnerModule).replace(
      DetailChildComponent,
      FakeDetailChildComponent,
    );
    const fixture = MockRender(
      '<source-status></source-status><detail-child></detail-child>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'source-status')),
    ).toBe('original status');
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'detail-child')),
    ).toBe('replacement child');
  });

  it('preserves intermediate registrations when the app imports the source first', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'app-item',
      ['standalone' as never]: false,
      template: 'original',
    })
    class AppItemComponent {}
    @Component({
      selector: 'app-item',
      ['standalone' as never]: false,
      template: '{{ "item" | label }}',
    })
    class AppReplacementComponent {}
    @NgModule({
      declarations: [AppItemComponent],
      exports: [AppItemComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class AppItemModule {}
    @NgModule({
      providers: [
        { provide: plugins, useValue: 'middle', multi: true },
      ],
    })
    class MiddleModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'sibling', multi: true },
      ],
    })
    class AppLabelModule {}
    @NgModule({
      imports: [AppItemModule, AppLabelModule],
      declarations: [AppReplacementComponent],
      exports: [AppReplacementComponent],
    })
    class AppOwnerModule {}
    @NgModule({
      imports: [AppItemModule, MiddleModule, AppOwnerModule],
      exports: [AppOwnerModule],
    })
    class AppModule {}
    TestBed.configureTestingModule({ imports: [AppModule] });
    expect(ngMocks.get(plugins)).toEqual([
      'source',
      'middle',
      'sibling',
    ]);
    TestBed.resetTestingModule();
    await MockBuilder(AppModule).replace(
      AppItemComponent,
      AppReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<app-item></app-item>')),
    ).toBe('replacement item');
    expect(ngMocks.get(plugins)).toEqual([
      'source',
      'middle',
      'sibling',
    ]);
  });

  it('uses the owner of a pipe replaced alongside a component', async () => {
    @Component({
      selector: 'info-cell',
      ['standalone' as never]: false,
      template: 'original',
    })
    class InfoComponent {}
    @Component({
      selector: 'info-cell',
      ['standalone' as never]: false,
      template: '{{ "info" | label }}',
    })
    class InfoReplacementComponent {}
    @NgModule({
      declarations: [InfoComponent, TargetPipe],
      exports: [InfoComponent],
    })
    class InfoModule {}
    @NgModule({
      imports: [InfoModule, FakeModule],
      declarations: [InfoReplacementComponent],
      exports: [InfoReplacementComponent],
    })
    class InfoOwnerModule {}
    await MockBuilder(InfoOwnerModule)
      .replace(InfoComponent, InfoReplacementComponent)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('<info-cell></info-cell>')),
    ).toBe('replacement info');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('keeps an imported pipe available for a direct re-export', async () => {
    @Component({
      selector: 'detail-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class DetailComponent {}
    @Component({
      selector: 'detail-row',
      ['standalone' as never]: false,
      template: '{{ "details" | label }}',
    })
    class DetailReplacementComponent {}
    @NgModule({
      imports: [FakeModule],
      declarations: [DetailComponent],
      exports: [DetailComponent, FakePipe],
    })
    class DetailModule {}
    @NgModule({
      imports: [DetailModule],
      declarations: [DetailReplacementComponent],
      exports: [DetailReplacementComponent],
    })
    class DetailOwnerModule {}
    await MockBuilder(DetailOwnerModule).replace(
      DetailComponent,
      DetailReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<detail-row></detail-row>')),
    ).toBe('replacement details');
  });

  it('inherits the mock policy of a feature module when resolving a replacement', async () => {
    @Component({
      selector: 'user-name',
      ['standalone' as never]: false,
      template: 'original',
    })
    class UserComponent {}
    @Component({
      selector: 'user-name',
      ['standalone' as never]: false,
      template: '{{ "user" | label }}',
    })
    class UserReplacementComponent {}
    @NgModule({
      declarations: [UserComponent, TargetPipe],
      exports: [UserComponent, TargetPipe],
    })
    class UserModule {}
    @NgModule({ imports: [UserModule], exports: [UserModule] })
    class UserFeatureModule {}
    @NgModule({
      imports: [UserFeatureModule],
      declarations: [UserReplacementComponent],
      exports: [UserReplacementComponent],
    })
    class UserOwnerModule {}
    await MockBuilder(UserOwnerModule)
      .mock(UserFeatureModule)
      .exclude(UserComponent);
    const control = MockRender(UserReplacementComponent);
    expect(
      isMockOf(ngMocks.findInstance(control, TargetPipe), TargetPipe),
    ).toBe(true);
    TestBed.resetTestingModule();
    await MockBuilder(UserOwnerModule)
      .mock(UserFeatureModule)
      .replace(UserComponent, UserReplacementComponent);
    const fixture = MockRender(UserReplacementComponent);
    expect(
      isMockOf(ngMocks.findInstance(fixture, TargetPipe), TargetPipe),
    ).toBe(true);
  });

  it('keeps the providers of a re-exporting feature ahead of a sibling', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'report-item',
      ['standalone' as never]: false,
      template: 'original',
    })
    class ReportComponent {}
    @Component({
      selector: 'report-item',
      ['standalone' as never]: false,
      template: '{{ "report" | label }}',
    })
    class ReportReplacementComponent {}
    @NgModule({
      declarations: [ReportComponent],
      exports: [ReportComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class ReportModule {}
    @NgModule({
      imports: [ReportModule],
      exports: [ReportModule],
      providers: [
        { provide: plugins, useValue: 'feature', multi: true },
      ],
    })
    class ReportFeatureModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'sibling', multi: true },
      ],
    })
    class ReportLabelModule {}
    @NgModule({
      imports: [ReportFeatureModule, ReportLabelModule],
      declarations: [ReportReplacementComponent],
      exports: [ReportReplacementComponent],
    })
    class ReportOwnerModule {}
    TestBed.configureTestingModule({ imports: [ReportOwnerModule] });
    expect(ngMocks.get(plugins)).toEqual([
      'source',
      'feature',
      'sibling',
    ]);
    TestBed.resetTestingModule();
    await MockBuilder(ReportOwnerModule).replace(
      ReportComponent,
      ReportReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<report-item></report-item>')),
    ).toBe('replacement report');
    expect(ngMocks.get(plugins)).toEqual([
      'source',
      'feature',
      'sibling',
    ]);
  });

  it('respects a mocked module when a replacement uses its exported pipe', async () => {
    @Component({
      selector: 'name-cell',
      ['standalone' as never]: false,
      template: 'original',
    })
    class NameComponent {}
    @Component({
      selector: 'name-cell',
      ['standalone' as never]: false,
      template: '{{ "name" | label }}',
    })
    class NameReplacementComponent {}
    @NgModule({
      declarations: [NameComponent, TargetPipe],
      exports: [NameComponent, TargetPipe],
    })
    class NameModule {}
    @NgModule({
      imports: [NameModule],
      declarations: [NameReplacementComponent],
      exports: [NameReplacementComponent],
    })
    class NameOwnerModule {}
    await MockBuilder(NameOwnerModule)
      .mock(NameModule)
      .exclude(NameComponent);
    const control = MockRender(NameReplacementComponent);
    expect(
      isMockOf(ngMocks.findInstance(control, TargetPipe), TargetPipe),
    ).toBe(true);
    TestBed.resetTestingModule();
    await MockBuilder(NameOwnerModule)
      .mock(NameModule)
      .replace(NameComponent, NameReplacementComponent);
    const fixture = MockRender(NameReplacementComponent);
    expect(
      isMockOf(ngMocks.findInstance(fixture, TargetPipe), TargetPipe),
    ).toBe(true);
  });

  it('keeps configured imports ahead of the source and sibling providers', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'config-host',
      ['standalone' as never]: false,
      template: 'original',
    })
    class ConfigComponent {}
    @Component({
      selector: 'config-host',
      ['standalone' as never]: false,
      template: '{{ "config" | label }}',
    })
    class ConfigReplacementComponent {}
    @NgModule({})
    class ConfigModule {}
    @NgModule({
      imports: [
        {
          ngModule: ConfigModule,
          providers: [
            { provide: plugins, useValue: 'config', multi: true },
          ],
        },
      ],
      declarations: [ConfigComponent],
      exports: [ConfigComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class ConfigSourceModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'sibling', multi: true },
      ],
    })
    class ConfigLabelModule {}
    @NgModule({
      imports: [ConfigSourceModule, ConfigLabelModule],
      declarations: [ConfigReplacementComponent],
      exports: [ConfigReplacementComponent],
    })
    class ConfigOwnerModule {}
    TestBed.configureTestingModule({ imports: [ConfigOwnerModule] });
    expect(ngMocks.get(plugins)).toEqual([
      'config',
      'source',
      'sibling',
    ]);
    TestBed.resetTestingModule();
    await MockBuilder(ConfigOwnerModule).replace(
      ConfigComponent,
      ConfigReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<config-host></config-host>')),
    ).toBe('replacement config');
    expect(ngMocks.get(plugins)).toEqual([
      'config',
      'source',
      'sibling',
    ]);
  });

  it('uses a private pipe without declaring it in two sibling modules', async () => {
    @NgModule({ declarations: [FakePipe], providers: [PipeService] })
    class PrivateLabelModule {}
    await MockBuilder(TargetModule)
      .keep(PrivateLabelModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('keeps the schema and excludes unused dependencies of a replacement', async () => {
    @Component({
      selector: 'user-card',
      ['standalone' as never]: false,
      template: 'original',
    })
    class CardComponent {}
    @Component({
      selector: 'user-card',
      ['standalone' as never]: false,
      template: '<user-avatar></user-avatar>user',
    })
    class CardReplacementComponent {}
    @NgModule({
      declarations: [CardComponent],
      exports: [CardComponent],
    })
    class CardModule {}
    @NgModule({ imports: [CardModule], exports: [CardModule] })
    class CardFeatureModule {}
    @NgModule({
      imports: [CardFeatureModule, FakeModule],
      declarations: [CardReplacementComponent, TargetPipe],
      exports: [CardReplacementComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
    class CardOwnerModule {}
    await MockBuilder(CardOwnerModule)
      .exclude(FakeModule)
      .exclude(TargetPipe)
      .replace(CardComponent, CardReplacementComponent);
    const fixture = MockRender('<user-card></user-card>');
    expect(ngMocks.formatText(fixture)).toBe('user');
    expect(ngMocks.find(fixture, 'user-avatar')).toBeDefined();
    expect(
      ngMocks.findInstance(PipeService, undefined),
    ).toBeUndefined();
  });

  it('shares one pipe across two replaced declarations', async () => {
    @Pipe({ name: 'label', ['standalone' as never]: false })
    class OtherPipe implements PipeTransform {
      public transform(value: string) {
        return 'other ' + value;
      }
    }
    @NgModule({ declarations: [OtherPipe], exports: [OtherPipe] })
    class OtherModule {}
    @NgModule({
      imports: [OtherModule, TargetModule],
      declarations: [FakePipe],
      exports: [FakePipe],
    })
    class SharedLabelModule {}
    await MockBuilder(SharedLabelModule)
      .replace(OtherPipe, FakePipe)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "shared" | label }}')),
    ).toBe('replacement shared');
  });

  it('leaves the exported pipe out of root declarations', () => {
    const metadata = MockBuilder()
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe)
      .build();
    expect(metadata.declarations).not.toContain(FakePipe);
    expect(metadata.imports).toContain(FakeModule);
  });

  it('uses the owner of a root replacement without its original module', async () => {
    await MockBuilder()
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('keeps the replacement declared locally without importing itself', async () => {
    @NgModule({
      declarations: [TargetPipe, FakePipe],
      exports: [TargetPipe, FakePipe],
    })
    class LocalModule {}
    await MockBuilder(LocalModule).replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
  });

  it('uses the replacement declared by the importing test module', async () => {
    @NgModule({
      imports: [TargetModule],
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [PipeService],
    })
    class ImportingOwnerModule {}
    await MockBuilder(ImportingOwnerModule).replace(
      TargetPipe,
      FakePipe,
    );
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('keeps template dependencies of a replacement declared by the parent', async () => {
    @Component({
      selector: 'test-child',
      ['standalone' as never]: false,
      template: 'original',
    })
    class SiblingSourceComponent {}
    @Component({
      selector: 'test-child',
      ['standalone' as never]: false,
      template: '{{ "label" | label }}',
    })
    class SiblingReplacementComponent {}
    @NgModule({
      declarations: [SiblingSourceComponent],
      exports: [SiblingSourceComponent],
    })
    class SiblingSourceModule {}
    @NgModule({
      imports: [SiblingSourceModule, FakeModule],
      declarations: [SiblingReplacementComponent],
      exports: [SiblingReplacementComponent],
    })
    class SiblingOwnerModule {}
    await MockBuilder(SiblingOwnerModule).replace(
      SiblingSourceComponent,
      SiblingReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<test-child></test-child>')),
    ).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('keeps the private pipe of a replacement declared by the parent', async () => {
    @Component({
      selector: 'private-child',
      ['standalone' as never]: false,
      template: 'original',
    })
    class PrivateSourceComponent {}
    @Component({
      selector: 'private-child',
      ['standalone' as never]: false,
      template: '{{ "label" | label }}',
    })
    class PrivateReplacementComponent {}
    @NgModule({
      declarations: [PrivateSourceComponent],
      exports: [PrivateSourceComponent],
    })
    class PrivateSourceModule {}
    @NgModule({
      imports: [PrivateSourceModule],
      declarations: [PrivateReplacementComponent, FakePipe],
      exports: [PrivateReplacementComponent],
    })
    class PrivateOwnerModule {}
    await MockBuilder(PrivateOwnerModule).replace(
      PrivateSourceComponent,
      PrivateReplacementComponent,
    );
    expect(
      ngMocks.formatText(
        MockRender('<private-child></private-child>'),
      ),
    ).toBe('replacement label');
  });

  it('uses the parent’s private replacement inside its exported component', async () => {
    @Component({
      selector: 'label-host',
      ['standalone' as never]: false,
      template: '{{ "host" | label }}',
    })
    class HostComponent {}
    @NgModule({
      imports: [TargetModule],
      declarations: [FakePipe, HostComponent],
      exports: [HostComponent],
    })
    class HostOwnerModule {}
    await MockBuilder(HostOwnerModule).replace(TargetPipe, FakePipe);
    expect(ngMocks.formatText(MockRender(HostComponent))).toBe(
      'replacement host',
    );
  });

  it('keeps the original module exports available to the parent replacement', async () => {
    @Component({
      selector: 'original-child',
      ['standalone' as never]: false,
      template: 'original',
    })
    class ExportedSourceComponent {}
    @Component({
      selector: 'original-child',
      ['standalone' as never]: false,
      template: '{{ "label" | label }}',
    })
    class ExportedReplacementComponent {}
    @NgModule({
      declarations: [ExportedSourceComponent, TargetPipe],
      exports: [ExportedSourceComponent, TargetPipe],
    })
    class ExportedSourceModule {}
    @NgModule({
      imports: [ExportedSourceModule],
      declarations: [ExportedReplacementComponent],
      exports: [ExportedReplacementComponent],
    })
    class ExportedOwnerModule {}
    await MockBuilder(ExportedOwnerModule).replace(
      ExportedSourceComponent,
      ExportedReplacementComponent,
    );
    expect(
      ngMocks.formatText(
        MockRender('<original-child></original-child>'),
      ),
    ).toBe('original label');
  });

  it('uses the owner loaded after the child and its pipe', async () => {
    @Component({
      selector: 'ordered-child',
      ['standalone' as never]: false,
      template: 'original',
    })
    class OrderedComponent {}
    @Component({
      selector: 'ordered-child',
      ['standalone' as never]: false,
      template: '{{ "label" | label }}',
    })
    class OrderedFakeComponent {}
    @NgModule({
      declarations: [TargetPipe, OrderedComponent],
      exports: [OrderedComponent, TargetPipe],
    })
    class OrderedModule {}
    @NgModule({
      imports: [OrderedModule],
      declarations: [OrderedFakeComponent],
      exports: [OrderedFakeComponent],
    })
    class OrderedOwnerModule {}
    await MockBuilder(OrderedModule)
      .keep(OrderedOwnerModule)
      .replace(OrderedComponent, OrderedFakeComponent);
    expect(
      ngMocks.formatText(
        MockRender('<ordered-child></ordered-child>'),
      ),
    ).toBe('original label');
  });

  it('shares a parent that replaces declarations from two modules', async () => {
    @Component({
      selector: 'page-header',
      ['standalone' as never]: false,
      template: 'header',
    })
    class HeaderComponent {}
    @Component({
      selector: 'page-footer',
      ['standalone' as never]: false,
      template: 'footer',
    })
    class FooterComponent {}
    @Component({
      selector: 'page-header',
      ['standalone' as never]: false,
      template: 'top',
    })
    class TopComponent {
      public topComponentPageHeader() {}
    }
    @Component({
      selector: 'page-footer',
      ['standalone' as never]: false,
      template: 'bottom',
    })
    class BottomComponent {
      public bottomComponentPageFooter() {}
    }
    @NgModule({
      declarations: [HeaderComponent],
      exports: [HeaderComponent],
    })
    class HeaderModule {}
    @NgModule({
      declarations: [FooterComponent],
      exports: [FooterComponent],
    })
    class FooterModule {}
    @NgModule({
      imports: [HeaderModule, FooterModule],
      declarations: [TopComponent, BottomComponent],
      exports: [TopComponent, BottomComponent],
    })
    class LayoutModule {}
    await MockBuilder(LayoutModule)
      .replace(HeaderComponent, TopComponent)
      .replace(FooterComponent, BottomComponent);
    const fixture = MockRender(
      '<page-header></page-header><page-footer></page-footer>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'page-header')),
    ).toBe('top');
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'page-footer')),
    ).toBe('bottom');
  });

  it('keeps providers in their original order when the template needs a sibling import', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'plugin-host',
      ['standalone' as never]: false,
      template: 'original',
    })
    class PluginComponent {}
    @Component({
      selector: 'plugin-host',
      ['standalone' as never]: false,
      template: '{{ "label" | label }}',
    })
    class PluginReplacementComponent {}
    @NgModule({
      declarations: [PluginComponent],
      exports: [PluginComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class PluginModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'sibling', multi: true },
      ],
    })
    class PluginLabelModule {}
    @NgModule({
      imports: [PluginModule, PluginLabelModule],
      declarations: [PluginReplacementComponent],
      exports: [PluginReplacementComponent],
    })
    class PluginOwnerModule {}
    TestBed.configureTestingModule({ imports: [PluginOwnerModule] });
    expect(ngMocks.get(plugins)).toEqual(['source', 'sibling']);
    TestBed.resetTestingModule();
    await MockBuilder(PluginOwnerModule).replace(
      PluginComponent,
      PluginReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<plugin-host></plugin-host>')),
    ).toBe('replacement label');
    expect(ngMocks.get(plugins)).toEqual(['source', 'sibling']);
  });

  it('uses the parent declaration through a globally kept import', () => {
    @NgModule({
      imports: [TargetModule],
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [PipeService],
    })
    class GlobalOwnerModule {}
    @NgModule({
      imports: [GlobalOwnerModule],
      exports: [GlobalOwnerModule],
    })
    class FeatureModule {}

    ngMocks.globalReplace(TargetPipe, FakePipe);
    ngMocks.globalKeep(GlobalOwnerModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(FeatureModule)],
      });
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(GlobalOwnerModule);
    }
  });

  it('keeps the replacement out of declarations when guts imports the owner', () => {
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      const metadata = ngMocks.guts(FakeModule, TargetModule);
      expect(metadata.declarations).not.toContain(FakePipe);
      TestBed.configureTestingModule(metadata);
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
    }
  });

  it('respects removal of the replacement owner from a kept module', async () => {
    @NgModule({ imports: [FakeModule] })
    class RemovedOwnerModule {}
    TestBed.overrideModule(RemovedOwnerModule, {
      set: { imports: [] },
    });
    await MockBuilder(TargetModule)
      .keep(RemovedOwnerModule)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(
      ngMocks.findInstance(PipeService, undefined),
    ).toBeUndefined();
  });

  it('uses the owner imported after the declaring module', async () => {
    await MockBuilder(TargetModule)
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('uses the owner imported before the declaring module', async () => {
    await MockBuilder(FakeModule)
      .keep(TargetModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
      true,
    );
  });

  it('uses the globally kept sibling without loading it for an independent replacement', () => {
    ngMocks.globalReplace(TargetPipe, FakePipe);
    ngMocks.globalKeep(FakeModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(TargetModule)],
      });
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(
        ngMocks.findInstance(PipeService, undefined),
      ).toBeUndefined();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FakeModule);
    }
  });
});
