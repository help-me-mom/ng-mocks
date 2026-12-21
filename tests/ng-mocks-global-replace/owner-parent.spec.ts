import {
  Component,
  Injectable,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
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

/**
 * A replacement declared by the parent could lose access to its template dependencies.
 * Check the parent's private declarations and the exports of its imports.
 * A globally kept parent must still provide its original service.
 */
describe('ng-mocks-global-replace:parent owner', () => {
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
});
