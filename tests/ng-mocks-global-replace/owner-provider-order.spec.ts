import {
  Component,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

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

/**
 * Importing a replacement's declaring module too early could reorder multi providers.
 * Compare the plugin order with Angular's original order.
 * Check that the replacement still renders with its template dependencies.
 */
describe('ng-mocks-global-replace:owner provider order', () => {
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
});
