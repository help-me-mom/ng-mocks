import {
  Component,
  forwardRef,
  InjectionToken,
  Input,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockModule,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'mock-component-import-child',
  standalone: true,
  template: 'real:{{ value }}',
})
class ChildComponent {
  public static constructed = 0;

  @Input() public value = '';

  public constructor() {
    ChildComponent.constructed += 1;
  }
}

@Component({
  selector: 'mock-component-import-host',
  standalone: true,
  imports: [ChildComponent],
  template:
    '<mock-component-import-child [value]="value"></mock-component-import-child>',
})
class HostComponent {
  public value = 'bound';
}

@Component({
  selector: 'mock-component-import-child',
  standalone: true,
  host: { 'data-native-replacement': '' },
  template: 'replacement:{{ value }}',
})
class ReplacementComponent {
  @Input() public value = '';
}

@Component({
  selector: 'forward-import-host',
  standalone: true,
  imports: [forwardRef(() => ChildComponent)],
  template:
    '<mock-component-import-child value="test"></mock-component-import-child>',
})
class ForwardHost {}

describe('MockComponent:standalone imports', () => {
  beforeEach(() => {
    ChildComponent.constructed = 0;
  });

  it('reuses the standalone mock when a kept import receives a provider override', () => {
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class KeptProviderModule {}
    @Component({
      selector: 'kept-provider-host',
      standalone: true,
      imports: [KeptProviderModule],
      template: '',
    })
    class KeptProviderHost {}

    ngMocks.globalKeep(KeptProviderModule);
    try {
      const first = MockComponent(KeptProviderHost);
      TestBed.overrideModule(KeptProviderModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      const second = MockComponent(KeptProviderHost);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(FLAG)).toBe('added');

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockComponent(KeptProviderHost)],
      });
      expect(() => ngMocks.get(FLAG)).toThrow();
    } finally {
      ngMocks.globalWipe(KeptProviderModule);
    }
  });

  it('keeps the mocked child when a standalone import gains a re-export', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class StandaloneExportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [StandaloneExportChildModule] })
    class StandaloneExportModule {}
    @Component({
      selector: 'standalone-export-host',
      standalone: true,
      imports: [StandaloneExportModule],
      template: '',
    })
    class StandaloneExportHost {}

    ngMocks.globalKeep(StandaloneExportModule);
    ngMocks.globalMock(StandaloneExportChildModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockComponent(StandaloneExportHost)],
      }).overrideModule(StandaloneExportModule, {
        add: { exports: [StandaloneExportChildModule] },
      });

      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(StandaloneExportChildModule);
      ngMocks.globalWipe(StandaloneExportModule);
    }
  });

  it('forwards an override into a prebuilt module imported by a standalone mock', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class NestedStandaloneModule {}
    @NgModule({ imports: [NestedStandaloneModule] })
    class PrebuiltStandaloneModule {}

    ngMocks.globalKeep(NestedStandaloneModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const prebuilt = MockModule(PrebuiltStandaloneModule);
      @Component({
        selector: 'prebuilt-import-host',
        standalone: true,
        imports: [prebuilt],
        template: '',
      })
      class PrebuiltImportHost {}
      TestBed.configureTestingModule({
        imports: [MockComponent(PrebuiltImportHost)],
      }).overrideModule(NestedStandaloneModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(NestedStandaloneModule);
    }
  });

  it('forwards a provider override through an explicitly supplied standalone mock', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ExplicitStandaloneModule {}
    @Component({
      standalone: true,
      imports: [ExplicitStandaloneModule],
      template: '',
    })
    class ExplicitStandaloneChild {}

    ngMocks.globalKeep(ExplicitStandaloneModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const prebuilt = MockComponent(ExplicitStandaloneChild);
      @Component({
        selector: 'explicit-standalone-host',
        standalone: true,
        imports: [prebuilt],
        template: '',
      })
      class ExplicitStandaloneHost {}
      TestBed.configureTestingModule({
        imports: [MockComponent(ExplicitStandaloneHost)],
      }).overrideModule(ExplicitStandaloneModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(ExplicitStandaloneModule);
    }
  });

  it('preserves the selections of a standalone mock imported by a kept module', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class BridgedStandaloneModule {}
    @Component({
      selector: 'bridged-standalone-child',
      standalone: true,
      imports: [BridgedStandaloneModule],
      template: '',
    })
    class BridgedStandaloneChild {}

    ngMocks.globalKeep(BridgedStandaloneModule);
    ngMocks.globalExclude(CONFIG);
    const prebuilt = MockComponent(BridgedStandaloneChild);
    @NgModule({ imports: [prebuilt] })
    class StandaloneBridgeModule {}
    @NgModule({ imports: [StandaloneBridgeModule] })
    class StandaloneBridgeRootModule {}
    ngMocks.globalKeep(StandaloneBridgeModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(StandaloneBridgeRootModule)],
      }).overrideModule(BridgedStandaloneModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(StandaloneBridgeModule);
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(BridgedStandaloneModule);
    }
  });

  it('keeps a nested re-export mocked through a prebuilt standalone component', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class NestedChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [NestedChildModule] })
    class NestedKeptModule {}
    @Component({
      selector: 'nested-export-host',
      standalone: true,
      imports: [NestedKeptModule],
      template: '',
    })
    class NestedExportHost {}

    ngMocks.globalKeep(NestedKeptModule);
    ngMocks.globalMock(NestedChildModule);
    const prebuilt = MockComponent(NestedExportHost);
    @NgModule({ imports: [prebuilt] })
    class BridgeModule {}
    @NgModule({ imports: [BridgeModule] })
    class RootModule {}
    ngMocks.globalKeep(BridgeModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(RootModule)],
      }).overrideModule(NestedKeptModule, {
        add: { exports: [NestedChildModule] },
      });
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(BridgeModule);
      ngMocks.globalWipe(NestedChildModule);
      ngMocks.globalWipe(NestedKeptModule);
    }
  });

  it('preserves nested selections when reusing a cached standalone import', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class CachedExportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [CachedExportChildModule] })
    class CachedExportModule {}
    @Component({
      selector: 'cached-import-child',
      standalone: true,
      imports: [CachedExportModule],
      template: '',
    })
    class CachedImport {}
    @Component({
      selector: 'cached-import-host',
      standalone: true,
      imports: [CachedImport],
      template: '',
    })
    class CachedImportHost {}

    ngMocks.globalKeep(CachedExportModule);
    ngMocks.globalMock(CachedExportChildModule);
    try {
      MockComponent(CachedImport);
      TestBed.configureTestingModule({
        imports: [MockComponent(CachedImportHost)],
      }).overrideModule(CachedExportModule, {
        add: { exports: [CachedExportChildModule] },
      });
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(CachedExportChildModule);
      ngMocks.globalWipe(CachedExportModule);
    }
  });

  it('uses the supplied class for a forward-referenced import', async () => {
    const mock = MockComponent(ChildComponent);
    await TestBed.configureTestingModule({
      imports: [ForwardHost, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(ForwardHost);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);
    expect(child.providerTokens).toContain(mock);
    expect(child.componentInstance.value).toBe('test');
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('accepts a forward reference next to a mock', () => {
    TestBed.configureTestingModule({
      imports: [
        forwardRef(() => HostComponent),
        MockComponent(ChildComponent),
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
  });

  it('mocks forward references in shallow imports', async () => {
    await MockBuilder(ForwardHost);
    const fixture = TestBed.createComponent(ForwardHost);
    fixture.detectChanges();
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('retains the explicit mock class and restores the real import on reset', async () => {
    const mock = MockComponent(ChildComponent);
    expect(MockComponent(ChildComponent)).toBe(mock);
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);

    // Being a mock of the same source is insufficient: callers supplied this class.
    expect(isMockOf(child.componentInstance, ChildComponent)).toBe(
      true,
    );
    expect(child.providerTokens).toContain(mock);
    expect(child.injector.get(mock, null)).toBe(
      child.componentInstance,
    );
    expect(child.componentInstance.value).toBe('bound');
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ChildComponent.constructed).toBe(0);

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    }).compileComponents();
    const realFixture = TestBed.createComponent(HostComponent);
    realFixture.detectChanges();
    const real = ngMocks.find(realFixture, ChildComponent);

    expect(isMockOf(real.componentInstance, ChildComponent)).toBe(
      false,
    );
    expect(real.componentInstance instanceof ChildComponent).toBe(
      true,
    );
    expect(real.componentInstance.value).toBe('bound');
    expect(ngMocks.formatText(realFixture)).toBe('real:bound');
    expect(ChildComponent.constructed).toBe(1);
  });

  it('removes both automatic and native occurrences when the installed mock is named explicitly', async () => {
    const mock = MockComponent(ChildComponent);
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    })
      .overrideComponent(HostComponent, { add: { imports: [mock] } })
      .overrideComponent(HostComponent, {
        remove: { imports: [mock] },
        add: { imports: [ReplacementComponent] },
      })
      .compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('replacement:bound');
    expect(ngMocks.find(fixture, ChildComponent, null)).toBeNull();
  });

  it('retains a native replacement made before automatic mocking', async () => {
    const mock = MockComponent(ChildComponent);
    TestBed.overrideComponent(HostComponent, {
      remove: { imports: [ChildComponent] },
      add: { imports: [mock] },
    });
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);

    expect(child.providerTokens).toContain(mock);
    expect(child.injector.get(mock, null)).toBe(
      child.componentInstance,
    );
    expect(child.componentInstance.value).toBe('bound');
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ChildComponent.constructed).toBe(0);
  });

  it('retains explicit identity across repeated mixed configurations', async () => {
    const mock = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    });
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);

    expect(child.providerTokens).toContain(mock);
    expect(child.injector.get(mock, null)).toBe(
      child.componentInstance,
    );
    expect(child.componentInstance.value).toBe('bound');
    expect(ngMocks.findAll(fixture, ChildComponent).length).toBe(1);
    expect(ChildComponent.constructed).toBe(0);
  });
  it('retains the latest supplied mock across two configurations', async () => {
    const first = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      imports: [HostComponent, first],
    });
    ngMocks.globalWipe(ChildComponent);
    const second = MockComponent(ChildComponent);
    expect(second).not.toBe(first);
    await TestBed.configureTestingModule({
      imports: [HostComponent, second],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);
    expect(child.providerTokens).toContain(second);
    expect(child.injector.get(second, null)).toBe(
      child.componentInstance,
    );
    expect(ChildComponent.constructed).toBe(0);
  });
});
