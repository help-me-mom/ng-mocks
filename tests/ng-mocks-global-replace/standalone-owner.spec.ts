import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'label', standalone: false })
class TargetPipe implements PipeTransform {
  public transform(value: string) {
    return 'original ' + value;
  }
}

@Pipe({ name: 'label', standalone: false })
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

@Component({
  selector: 'target-host',
  standalone: true,
  imports: [FakeModule],
  template: '',
})
class TargetHost {}

/**
 * Switching between standalone imports and module declarations could
 * lose a replacement's dependencies or change provider order.
 * Check components and pipes across imports and re-exports, including
 * late template changes and removal of the module that owns a replacement.
 */
describe('ng-mocks-global-replace:standalone owner', () => {
  it('keeps standalone labels available after a late page override', async () => {
    @Component({
      selector: 'app-label',
      standalone: true,
      template: 'Label',
    })
    class PageLabelComponent {}
    @Component({
      selector: 'app-item',
      standalone: false,
      template: 'original',
    })
    class PageItemComponent {}
    @Component({
      selector: 'app-item',
      standalone: false,
      template: '<app-label></app-label>',
    })
    class PageItemReplacementComponent {
      public pageItemReplacementComponentStandaloneOwner() {}
    }
    @Component({
      selector: 'app-page',
      standalone: false,
      template: 'Page',
    })
    class PageComponent {}
    @Component({
      selector: 'app-heading',
      standalone: false,
      template: '<app-label></app-label>',
    })
    class HeadingComponent {}
    @NgModule({
      imports: [PageLabelComponent],
      declarations: [
        PageItemComponent,
        PageComponent,
        HeadingComponent,
      ],
      exports: [
        PageItemComponent,
        PageComponent,
        HeadingComponent,
        PageLabelComponent,
      ],
    })
    class PageModule {}
    @NgModule({
      imports: [PageModule],
      declarations: [PageItemReplacementComponent],
      exports: [
        PageItemReplacementComponent,
        PageComponent,
        HeadingComponent,
      ],
    })
    class PageOwnerModule {}
    await MockBuilder(PageOwnerModule)
      .replace(PageItemComponent, PageItemReplacementComponent)
      .beforeCompileComponents(testBed => {
        testBed.overrideTemplate(
          PageComponent,
          '<app-item></app-item>',
        );
      });
    const fixture = MockRender(
      '<app-heading></app-heading><app-page></app-page>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(fixture, HeadingComponent)),
    ).toBe('Label');
    expect(
      ngMocks.formatText(ngMocks.find(fixture, PageComponent)),
    ).toBe('Label');
  });

  it('keeps providers of a re-exported standalone child on the original import path', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'app-item',
      standalone: false,
      template: 'original',
    })
    class SharedItemComponent {}
    @Component({
      selector: 'app-item',
      standalone: false,
      template: '<item-label></item-label>',
    })
    class SharedItemReplacementComponent {
      public sharedItemReplacementComponentReExportedLabel() {}
    }
    @NgModule({
      declarations: [SharedItemComponent],
      exports: [SharedItemComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class SharedItemModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'sibling', multi: true },
      ],
    })
    class SharedLabelModule {}
    @Component({
      selector: 'item-label',
      standalone: true,
      imports: [SharedLabelModule],
      template: '{{ "item" | label }}',
    })
    class SharedItemLabelComponent {}
    @NgModule({
      imports: [SharedItemLabelComponent],
      exports: [SharedItemLabelComponent],
    })
    class LabelFeatureModule {}
    @NgModule({
      imports: [SharedItemModule, LabelFeatureModule],
      declarations: [SharedItemReplacementComponent],
      exports: [SharedItemReplacementComponent],
    })
    class SharedItemOwnerModule {}
    TestBed.configureTestingModule({
      imports: [SharedItemOwnerModule],
    });
    expect(ngMocks.get(plugins)).toEqual(['source', 'sibling']);
    TestBed.resetTestingModule();
    await MockBuilder(SharedItemOwnerModule).replace(
      SharedItemComponent,
      SharedItemReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<app-item></app-item>')),
    ).toBe('replacement item');
    expect(ngMocks.get(plugins)).toEqual(['source', 'sibling']);
  });

  it('keeps providers of an imported standalone child on the original import path', async () => {
    const plugins = new InjectionToken<string[]>('plugins');
    @Component({
      selector: 'app-item',
      standalone: false,
      template: 'original',
    })
    class ItemComponent {}
    @Component({
      selector: 'app-item',
      standalone: false,
      template: '<item-label></item-label>',
    })
    class ItemReplacementComponent {
      public itemReplacementComponentImportedLabel() {}
    }
    @NgModule({
      declarations: [ItemComponent],
      exports: [ItemComponent],
      providers: [
        { provide: plugins, useValue: 'source', multi: true },
      ],
    })
    class ItemModule {}
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [
        { provide: plugins, useValue: 'sibling', multi: true },
      ],
    })
    class LabelModule {}
    @Component({
      selector: 'item-label',
      standalone: true,
      imports: [LabelModule],
      template: '{{ "item" | label }}',
    })
    class ItemLabelComponent {}
    @NgModule({
      imports: [ItemModule, ItemLabelComponent],
      declarations: [ItemReplacementComponent],
      exports: [ItemReplacementComponent],
    })
    class ItemOwnerModule {}
    TestBed.configureTestingModule({ imports: [ItemOwnerModule] });
    expect(ngMocks.get(plugins)).toEqual(['source', 'sibling']);
    TestBed.resetTestingModule();
    await MockBuilder(ItemOwnerModule).replace(
      ItemComponent,
      ItemReplacementComponent,
    );
    expect(
      ngMocks.formatText(MockRender('<app-item></app-item>')),
    ).toBe('replacement item');
    expect(ngMocks.get(plugins)).toEqual(['source', 'sibling']);
  });

  it('replaces an imported standalone child with a component from the parent', async () => {
    @Component({
      selector: 'imported-child',
      standalone: true,
      template: 'original',
    })
    class ImportedChildComponent {}
    @Component({
      selector: 'imported-child',
      standalone: false,
      template: '{{ "child" | label }}',
    })
    class ClassicChildComponent {}
    @NgModule({
      imports: [ImportedChildComponent],
      exports: [ImportedChildComponent],
    })
    class ImportedChildModule {}
    @NgModule({
      imports: [ImportedChildModule],
      declarations: [ClassicChildComponent, FakePipe],
      exports: [ClassicChildComponent],
    })
    class ChildOwnerModule {}
    await MockBuilder(ChildOwnerModule).replace(
      ImportedChildComponent,
      ClassicChildComponent,
    );
    expect(
      ngMocks.formatText(
        MockRender('<imported-child></imported-child>'),
      ),
    ).toBe('replacement child');
  });

  it('uses the parent declaration when the child imports the source pipe', async () => {
    @Pipe({ name: 'label', standalone: true })
    class ImportedPipe implements PipeTransform {
      public transform(value: string) {
        return 'original ' + value;
      }
    }
    @NgModule({ imports: [ImportedPipe], exports: [ImportedPipe] })
    class ImportedModule {}
    @NgModule({
      imports: [ImportedModule],
      declarations: [FakePipe],
      exports: [FakePipe],
    })
    class ImportedOwnerModule {}
    await MockBuilder(ImportedOwnerModule).replace(
      ImportedPipe,
      FakePipe,
    );
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
  });

  it('imports a standalone replacement of a local template dependency', async () => {
    @Component({
      selector: 'test-child',
      standalone: false,
      template: 'original',
    })
    class StandaloneSourceComponent {}
    @Component({
      selector: 'test-child',
      standalone: false,
      template: '{{ "label" | label }}',
    })
    class StandaloneReplacementComponent {}
    @Pipe({ name: 'label', standalone: true })
    class StandalonePipe implements PipeTransform {
      public transform(value: string) {
        return 'standalone ' + value;
      }
    }
    @NgModule({
      declarations: [StandaloneSourceComponent],
      exports: [StandaloneSourceComponent],
    })
    class StandaloneSourceModule {}
    @NgModule({
      imports: [StandaloneSourceModule],
      declarations: [StandaloneReplacementComponent, TargetPipe],
      exports: [StandaloneReplacementComponent],
    })
    class StandaloneOwnerModule {}
    await MockBuilder(StandaloneOwnerModule)
      .replace(
        StandaloneSourceComponent,
        StandaloneReplacementComponent,
      )
      .replace(TargetPipe, StandalonePipe);
    expect(
      ngMocks.formatText(MockRender('<test-child></test-child>')),
    ).toBe('standalone label');
  });

  it('uses a classic replacement of an imported standalone dependency', async () => {
    @Component({
      selector: 'test-child',
      standalone: false,
      template: 'original',
    })
    class SourceComponent {}
    @Component({
      selector: 'test-child',
      standalone: false,
      template: '{{ "label" | label }}',
    })
    class ReplacementComponent {}
    @Pipe({ name: 'label', standalone: true })
    class OriginalPipe implements PipeTransform {
      public transform(value: string) {
        return 'original ' + value;
      }
    }
    @NgModule({
      declarations: [SourceComponent],
      exports: [SourceComponent],
    })
    class SourceModule {}
    @NgModule({
      imports: [SourceModule, OriginalPipe],
      declarations: [ReplacementComponent],
      exports: [ReplacementComponent],
    })
    class ReplacementOwnerModule {}
    await MockBuilder(ReplacementOwnerModule)
      .replace(SourceComponent, ReplacementComponent)
      .replace(OriginalPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('<test-child></test-child>')),
    ).toBe('replacement label');
  });

  it('respects removal of the replacement owner from the kept host', async () => {
    TestBed.overrideComponent(TargetHost, {
      remove: { imports: [FakeModule] },
    });
    await MockBuilder(TargetModule)
      .keep(TargetHost)
      .replace(TargetPipe, FakePipe);
    expect(
      ngMocks.formatText(MockRender('{{ "label" | label }}')),
    ).toBe('replacement label');
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });
});
