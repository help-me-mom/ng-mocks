import {
  Component,
  Directive,
  Injectable,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'target-child',
  standalone: false,
  template: 'original',
})
class TargetComponent {}

@Component({
  selector: 'target-child',
  standalone: true,
  template: 'replacement',
})
class FakeComponent {}

@Pipe({ name: 'label', standalone: true })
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

@NgModule({
  imports: [TargetPipe],
  declarations: [TargetComponent],
  exports: [TargetPipe, TargetComponent],
})
class TargetModule {}

@Component({
  selector: 'target-host',
  standalone: true,
  imports: [TargetPipe],
  template: '{{ "host" | label }}',
})
class TargetHost {}

@Directive({ selector: '[target]', standalone: false })
class TargetDirective {}

@Directive({ selector: '[target]', standalone: true })
class FakeDirective {}

@Directive({ selector: '[target]', standalone: false })
class LocalDirective {}

@NgModule({
  imports: [FakeDirective],
  declarations: [LocalDirective],
  exports: [LocalDirective],
})
class LocalModule {}

@NgModule({
  declarations: [TargetDirective],
  exports: [TargetDirective],
})
class DirectiveModule {}

@Injectable()
class PipeService {}

@NgModule({
  declarations: [FakePipe],
  exports: [FakePipe],
  providers: [PipeService],
})
class FakeModule {}

@Component({
  selector: 'pipe-consumer',
  standalone: false,
  template: '{{ "consumer" | label }}',
})
class ConsumerComponent {}

@NgModule({
  imports: [TargetPipe],
  declarations: [ConsumerComponent],
  exports: [ConsumerComponent],
})
class ConsumerModule {}

@NgModule({
  imports: [ConsumerModule, FakeModule],
  exports: [ConsumerModule, FakePipe],
})
class SharedModule {}

@Pipe({ name: 'label', standalone: false })
class PrivatePipe implements PipeTransform {
  public transform(value: string) {
    return 'private ' + value;
  }
}

@NgModule({ declarations: [PrivatePipe], providers: [PipeService] })
class PrivateModule {}

@NgModule({ imports: [PrivateModule] })
class PrivateFeatureModule {}

@NgModule({ imports: [FakeModule], exports: [FakeModule] })
class SharedPipesModule {}

@NgModule({ imports: [FakeModule] })
class FeatureModule {}

@NgModule({
  imports: [{ ngModule: FakeModule, providers: [PipeService] }],
})
class ConfiguredFeatureModule {}

@NgModule({ imports: [SharedPipesModule] })
class NestedFeatureModule {}

@NgModule({ imports: [SharedPipesModule, FeatureModule] })
class SharedFeatureModule {}

@NgModule({})
class EmptyModule {}

@NgModule({ imports: [TargetPipe, EmptyModule] })
class OtherFeatureModule {}

@NgModule({
  imports: [TargetModule, FeatureModule],
  exports: [TargetModule],
})
class ParentModule {}

@NgModule({
  imports: [TargetModule],
  exports: [TargetModule, FeatureModule],
})
class ExportModule {}

@Component({
  selector: 'shared-host',
  standalone: true,
  imports: [TargetPipe, FeatureModule],
  template: '{{ "host" | label }}',
})
class SharedHost {}

@NgModule({ imports: [SharedHost], exports: [SharedHost] })
class SharedHostModule {}

describe('ng-mocks-global-replace:standalone', () => {
  it('uses the replacement already declared by the consumer without importing itself', async () => {
    await MockBuilder(LocalModule).replace(
      FakeDirective,
      LocalDirective,
    );
    MockRender('<span target></span>');

    expect(ngMocks.findInstances(LocalDirective).length).toBe(1);
    expect(ngMocks.findInstances(FakeDirective)).toEqual([]);
  });

  it('uses the declaring module when its parent re-exports the replacement', async () => {
    await MockBuilder(SharedModule).replace(TargetPipe, FakePipe);
    const fixture = MockRender(
      '<pipe-consumer></pipe-consumer>{{ "root" | label }}',
    );

    expect(ngMocks.formatText(fixture)).toBe(
      'replacement consumerreplacement root',
    );
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses the owner loaded by an explicitly kept standalone host', async () => {
    await MockBuilder()
      .keep(SharedHost)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender(SharedHost);
    expect(ngMocks.formatText(fixture)).toBe('replacement host');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('keeps the original child when the consumer and the owner are globally kept', () => {
    ngMocks.globalKeep(TargetModule);
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      const fixture = MockRender(
        '<target-child></target-child>{{ "label" | label }}',
      );
      expect(ngMocks.formatText(fixture)).toBe(
        'originalreplacement label',
      );
      expect(isMockOf(ngMocks.get(PipeService), PipeService)).toBe(
        false,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(TargetModule);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('uses the owner with a globally mocked provider in a direct module mock', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalMock(PipeService);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
      expect(isMockOf(ngMocks.get(PipeService), PipeService)).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(PipeService);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('leaves an excluded owner out of a kept feature module', async () => {
    await MockBuilder(TargetModule)
      .keep(FeatureModule)
      .exclude(FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });

  it('respects removal of the owner from a kept feature module', async () => {
    TestBed.overrideModule(FeatureModule, { set: { imports: [] } });
    await MockBuilder(TargetModule)
      .keep(FeatureModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });

  it('respects removal of the configured owner from a kept feature module', async () => {
    TestBed.overrideModule(ConfiguredFeatureModule, {
      set: { imports: [] },
    });
    await MockBuilder(TargetModule)
      .keep(ConfiguredFeatureModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });

  it('respects removal of a shared module that imports the owner', async () => {
    TestBed.overrideModule(NestedFeatureModule, {
      remove: { imports: [SharedPipesModule] },
    });
    await MockBuilder(TargetModule)
      .keep(NestedFeatureModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });

  it('removes both imports that share the same owner', async () => {
    TestBed.overrideModule(SharedFeatureModule, {
      set: { imports: [] },
    });
    await MockBuilder(TargetModule)
      .keep(SharedFeatureModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });

  it('uses the owner added to the kept module by TestBed', async () => {
    TestBed.overrideModule(FeatureModule, {
      set: { imports: [SharedPipesModule] },
    });
    await MockBuilder(TargetModule)
      .keep(FeatureModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('loads the owner added to an empty kept module by TestBed', async () => {
    TestBed.overrideModule(EmptyModule, {
      add: { imports: [SharedPipesModule] },
    });
    await MockBuilder(TargetModule)
      .keep(EmptyModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('keeps the original feature when TestBed removes unrelated imports', async () => {
    TestBed.overrideModule(OtherFeatureModule, {
      set: { imports: [] },
    });
    await MockBuilder(TargetModule)
      .keep(OtherFeatureModule)
      .replace(TargetPipe, FakePipe);
    expect(TestBed.inject(OtherFeatureModule).constructor).toBe(
      OtherFeatureModule,
    );
    expect(TestBed.inject(PipeService, null)).toBeNull();
  });

  it('uses the owner selected by a module replacement', async () => {
    await MockBuilder(ParentModule)
      .replace(FeatureModule, FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses the owner selected by a global module replacement', () => {
    ngMocks.globalReplace(FeatureModule, FakeModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
      expect(ngMocks.get(PipeService)).toBeDefined();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('uses the owner reached through a standalone import of a mocked module', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(SharedHostModule)],
      });
      const fixture = MockRender(SharedHost);
      expect(ngMocks.findInstance(fixture, SharedHost)).toBeDefined();
      expect(ngMocks.get(PipeService)).toBeDefined();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('uses the owner imported alongside the pipe by a mocked standalone host', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      const host = MockComponent(SharedHost);
      TestBed.configureTestingModule({ imports: [host] });
      TestBed.overrideComponent(host, {
        set: { template: '{{ "host" | label }}' },
      });
      const fixture = MockRender(SharedHost);
      expect(ngMocks.formatText(fixture)).toBe('replacement host');
      expect(ngMocks.get(PipeService)).toBeDefined();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('does not import the owner through an excluded module', () => {
    ngMocks.globalKeep(FakeModule);
    ngMocks.globalExclude(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
      expect(TestBed.inject(PipeService, null)).toBeNull();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
      ngMocks.globalWipe(FakeModule);
    }
  });

  it('uses the nested owner when both modules are kept', async () => {
    await MockBuilder(TargetModule)
      .keep(FeatureModule)
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses the owner loaded by a globally kept re-export', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ExportModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('checks the kept owner before using a cached child module', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      const child = MockModule(TargetModule);
      expect(MockModule(TargetModule)).toBe(child);
      TestBed.configureTestingModule({ imports: [child] });
      expect(TestBed.inject(PipeService, null)).toBeNull();
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
      expect(ngMocks.get(PipeService)).toBeDefined();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('leaves a previously kept owner out of a separate module', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      expect(ngMocks.get(PipeService)).toBeDefined();
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        imports: [MockModule(TargetModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
      expect(TestBed.inject(PipeService, null)).toBeNull();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('uses the owner in a globally kept feature when mocking a module directly', () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('uses the owner imported privately by a kept feature module', async () => {
    await MockBuilder(TargetModule)
      .keep(FeatureModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
  });

  it('uses the owner in a globally kept feature when the builder mocks its parent', async () => {
    ngMocks.globalKeep(FeatureModule);
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      await MockBuilder(undefined, ParentModule);
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
      expect(ngMocks.get(PipeService)).toBeDefined();
    } finally {
      ngMocks.globalWipe(TargetPipe);
      ngMocks.globalWipe(FeatureModule);
    }
  });

  it('uses the kept owner with a mocked provider', async () => {
    await MockBuilder(TargetModule)
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe)
      .mock(PipeService);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(isMockOf(ngMocks.get(PipeService), PipeService)).toBe(
      true,
    );
  });

  it('uses the owner behind a kept module re-export', async () => {
    await MockBuilder(TargetModule)
      .keep(SharedPipesModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
  });

  it('uses the replacement owner imported after the consumer module', async () => {
    await MockBuilder(TargetModule)
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
  });

  it('uses the replacement owner imported before the consumer module', async () => {
    await MockBuilder(FakeModule)
      .keep(TargetModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
  });

  it('replaces an imported pipe when mocking a module directly', () => {
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(TargetModule)],
      });
      const fixture = MockRender('{{ "label" | label }}');
      expect(ngMocks.formatText(fixture)).toBe('replacement label');
    } finally {
      ngMocks.globalWipe(TargetPipe);
    }
  });

  it('uses the kept module that exports a replacement pipe', async () => {
    await MockBuilder(TargetHost)
      .keep(FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender(TargetHost);
    expect(ngMocks.formatText(fixture)).toBe('replacement host');
  });

  it('uses the module that exports the replacement through exportAll', async () => {
    await MockBuilder()
      .keep(PrivateModule, { exportAll: true })
      .replace(TargetPipe, PrivatePipe);
    const fixture = MockRender('{{ "label" | label }}');

    expect(ngMocks.formatText(fixture)).toBe('private label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses the replacement exported through exportAll in a standalone host', async () => {
    await MockBuilder(TargetHost)
      .keep(PrivateModule, { exportAll: true })
      .replace(TargetPipe, PrivatePipe);
    const fixture = MockRender(TargetHost);

    expect(ngMocks.formatText(fixture)).toBe('private host');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses exportAll on the replacement owner after the consumer module', async () => {
    await MockBuilder(TargetModule)
      .keep(PrivateModule, { exportAll: true })
      .replace(TargetPipe, PrivatePipe);
    const fixture = MockRender('{{ "label" | label }}');

    expect(ngMocks.formatText(fixture)).toBe('private label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses a replacement exported individually by the kept module', async () => {
    await MockBuilder()
      .keep(PrivateModule)
      .keep(PrivatePipe, { export: true })
      .replace(TargetPipe, PrivatePipe);
    const fixture = MockRender('{{ "label" | label }}');

    expect(ngMocks.formatText(fixture)).toBe('private label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('uses an individually exported pipe inside a kept feature module', async () => {
    await MockBuilder(TargetModule)
      .keep(PrivateFeatureModule)
      .keep(PrivatePipe, { export: true })
      .replace(TargetPipe, PrivatePipe);
    const fixture = MockRender('{{ "label" | label }}');

    expect(ngMocks.formatText(fixture)).toBe('private label');
    expect(ngMocks.get(PipeService)).toBeDefined();
  });

  it('imports the nested owner with a mocked provider into a standalone host', async () => {
    await MockBuilder(TargetHost)
      .keep(FeatureModule)
      .mock(PipeService)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender(TargetHost);

    expect(ngMocks.formatText(fixture)).toBe('replacement host');
    expect(isMockOf(ngMocks.get(PipeService), PipeService)).toBe(
      true,
    );
  });

  it('uses the nested owner with a mocked provider after a consumer module', async () => {
    await MockBuilder(TargetModule)
      .keep(FeatureModule)
      .mock(PipeService)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');

    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(isMockOf(ngMocks.get(PipeService), PipeService)).toBe(
      true,
    );
  });

  it('uses the supplied pipe even when its usual module is mocked', async () => {
    await MockBuilder(TargetHost)
      .mock(FakeModule)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender(TargetHost);
    expect(ngMocks.formatText(fixture)).toBe('replacement host');
  });

  it('imports the replacement into a module with no original imports', () => {
    ngMocks.globalReplace(TargetDirective, FakeDirective);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(DirectiveModule)],
      });
      const fixture = MockRender('<span target></span>');
      expect(
        ngMocks.findInstance(fixture, FakeDirective),
      ).toBeDefined();
      expect(ngMocks.findInstances(fixture, TargetDirective)).toEqual(
        [],
      );
    } finally {
      ngMocks.globalWipe(TargetDirective);
    }
  });

  it('resolves a replacement pipe in a kept standalone component', async () => {
    await MockBuilder(TargetHost).replace(TargetPipe, FakePipe);
    const fixture = MockRender(TargetHost);
    expect(ngMocks.formatText(fixture)).toBe('replacement host');
  });

  it('retains the standalone pipe when moving the replacement component into imports', async () => {
    await MockBuilder(TargetModule).replace(
      TargetComponent,
      FakeComponent,
    );
    const fixture = MockRender(
      '<target-child></target-child>{{ "label" | label }}',
    );
    expect(ngMocks.formatText(fixture)).toBe(
      'replacementoriginal label',
    );
  });

  it('retains the original component in a kept module when only the pipe changes', async () => {
    await MockBuilder(TargetModule).replace(TargetPipe, FakePipe);
    const fixture = MockRender(
      '<target-child></target-child>{{ "label" | label }}',
    );
    expect(ngMocks.formatText(fixture)).toBe(
      'originalreplacement label',
    );
  });

  it('resolves a global replacement when extracting the module declarations', () => {
    ngMocks.globalReplace(TargetComponent, FakeComponent);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(undefined, TargetModule),
      );
      const fixture = MockRender('<target-child></target-child>');
      expect(ngMocks.formatText(fixture)).toBe('replacement');
    } finally {
      ngMocks.globalWipe(TargetComponent);
    }
  });

  it('imports the standalone replacement for a declared component', async () => {
    await MockBuilder().replace(TargetComponent, FakeComponent);
    const fixture = MockRender('<target-child></target-child>');
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, FakeComponent),
    ).toBeDefined();
  });

  it('declares a replacement for a standalone pipe', async () => {
    await MockBuilder().replace(TargetPipe, FakePipe);
    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
  });

  it('exports the replacements from the mocked module', async () => {
    await MockBuilder()
      .mock(TargetModule)
      .replace(TargetComponent, FakeComponent)
      .replace(TargetPipe, FakePipe);
    const fixture = MockRender(
      '<target-child></target-child>{{ "label" | label }}',
    );
    expect(ngMocks.formatText(fixture)).toBe(
      'replacementreplacement label',
    );
  });
});
