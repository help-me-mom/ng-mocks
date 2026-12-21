import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Injectable,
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
 * They check template scope, schemas and mock choices.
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
