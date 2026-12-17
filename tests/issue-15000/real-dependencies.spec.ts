import {
  forwardRef,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockPipe,
  MockRender,
  ngMocks,
} from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');

@NgModule({ providers: [{ provide: CONFIG, useValue: 'base' }] })
class BaseModule {}

const configured = {
  ngModule: BaseModule,
  providers: [{ provide: CONFIG, useValue: 'configured' }],
};

@NgModule({ imports: [configured] })
class ParentModule {}

@NgModule({})
class OtherModule {}

@NgModule({ providers: [{ provide: CONFIG, useValue: 'sibling' }] })
class SiblingModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:real dependencies', () => {
  it('uses the same provider key for the real wrapper and its sibling', () => {
    let reads = 0;
    const provider = {
      get provide() {
        reads += 1;
        return reads === 1
          ? CONFIG
          : new InjectionToken<string>('other');
      },
      useValue: 'configured',
    };

    TestBed.configureTestingModule({
      imports: [
        MockModule(SiblingModule),
        { ngModule: OtherModule, providers: [provider] },
      ],
    });

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(reads).toBe(1);
  });

  it('reads the token of a real wrapper factory once when multi is false', () => {
    const other = new InjectionToken<string>('other');
    let reads = 0;
    const provider = {
      get provide() {
        reads += 1;
        return reads === 1 ? CONFIG : other;
      },
      multi: false,
      useFactory: () => 'configured',
    };

    TestBed.configureTestingModule({
      imports: [
        MockModule(SiblingModule),
        { ngModule: OtherModule, providers: [provider] },
      ],
    });

    // The singleton factory must replace the sibling's value under the first token.
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(reads).toBe(1);
  });

  it('registers the first forwarded token of a real wrapper provider', () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const initial = forwardRef(() => first);
    const changed = forwardRef(() => second);
    let reads = 0;
    const provider = {
      get provide() {
        reads += 1;
        return reads === 1 ? initial : changed;
      },
      useValue: 'configured',
    };

    TestBed.configureTestingModule({
      imports: [
        { ngModule: OtherModule, providers: [provider] },
        MockModule(SiblingModule),
      ],
    });

    // Discovery and registration must use the same token.
    expect(ngMocks.get(first)).toBe('configured');
    expect(() => ngMocks.get(second)).toThrow();
    expect(reads).toBe(1);
  });

  it('reads a real wrapper provider array entry once', () => {
    const token = new InjectionToken<string>('value');
    const providers = [{ provide: token, useValue: 'first' }];
    let reads = 0;
    Object.defineProperty(providers, 0, {
      get: () => {
        reads += 1;
        return {
          provide: token,
          useValue: reads === 1 ? 'first' : 'second',
        };
      },
    });

    TestBed.configureTestingModule({
      imports: [
        { ngModule: OtherModule, providers },
        MockModule(SiblingModule),
      ],
    });

    expect(ngMocks.get(token)).toBe('first');
    expect(reads).toBe(1);
  });

  it('keeps a sibling provider mocked after TestBed removes the real import', () => {
    TestBed.overrideModule(ParentModule, {
      remove: { imports: [configured] },
    });
    TestBed.configureTestingModule({
      imports: [ParentModule, MockModule(SiblingModule)],
    });

    // The removed import was the only real dependency on CONFIG.
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps a sibling provider mocked when guts excludes a nested wrapper', () => {
    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        reads += 1;
        return [{ provide: CONFIG, useValue: 'excluded' }];
      },
    };
    @NgModule({ imports: [wrapper] })
    class WrapperParentModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(
        WrapperParentModule,
        { ngModule: SiblingModule },
        OtherModule,
      ),
    );

    // The excluded wrapper cannot keep CONFIG in the mocked sibling.
    expect(reads).toBe(0);
    expect(() => ngMocks.get(OtherModule)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps a sibling provider mocked after TestBed removes the real provider', () => {
    TestBed.overrideModule(BaseModule, {
      remove: { providers: [{ provide: CONFIG, useValue: 'base' }] },
    });
    TestBed.configureTestingModule({
      imports: [BaseModule, MockModule(SiblingModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('ignores a removal when the real module has no imports', () => {
    TestBed.overrideModule(OtherModule, {
      remove: { imports: [BaseModule] },
    });
    TestBed.configureTestingModule({
      imports: [OtherModule, MockModule(SiblingModule)],
    });

    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps a shared provider through an import added by TestBed', () => {
    TestBed.overrideModule(OtherModule, {
      add: { imports: [BaseModule] },
    });
    TestBed.configureTestingModule({
      imports: [OtherModule, MockModule(SiblingModule)],
    });

    // Both modules now provide the kept token. The last registration wins.
    expect(ngMocks.get(CONFIG)).toBe('sibling');
  });

  it('keeps a shared provider supplied only by an added wrapper', () => {
    @NgModule({})
    class EmptyModule {}

    TestBed.overrideModule(OtherModule, {
      add: {
        imports: [
          {
            ngModule: EmptyModule,
            providers: [{ provide: CONFIG, useValue: 'configured' }],
          },
        ],
      },
    });
    TestBed.configureTestingModule({
      imports: [OtherModule, MockModule(SiblingModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('sibling');
  });

  it('keeps the child mocked when TestBed sets the same imports', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class RetainedChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [RetainedChildModule] })
    class RetainedParentModule {}

    TestBed.overrideModule(RetainedParentModule, {
      set: { imports: [RetainedChildModule] },
    });
    TestBed.configureTestingModule({
      imports: [
        MockModule(RetainedChildModule),
        RetainedParentModule,
      ],
    });

    // A real child in the later import would replace the mock's provider.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('keeps the child mocked when TestBed replaces the imports after configuration', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LateImportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [LateImportChildModule] })
    class LateImportParentModule {}

    TestBed.configureTestingModule({
      imports: [
        MockModule(LateImportChildModule),
        LateImportParentModule,
      ],
    }).overrideModule(LateImportParentModule, {
      set: { imports: [LateImportChildModule, OtherModule] },
    });

    // The new import must register without restoring the real child.
    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('keeps the child mocked in later imports and exports after an earlier provider override', () => {
    const added = new InjectionToken<string>('added');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class RetainedScopeChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [RetainedScopeChildModule] })
    class RetainedScopeParentModule {}
    @NgModule({})
    class ExtraExportModule {}

    TestBed.overrideModule(RetainedScopeParentModule, {
      add: { providers: [{ provide: added, useValue: 'added' }] },
    });
    TestBed.configureTestingModule({
      imports: [
        MockModule(RetainedScopeChildModule),
        RetainedScopeParentModule,
      ],
    })
      .overrideModule(RetainedScopeParentModule, {
        set: { imports: [RetainedScopeChildModule, OtherModule] },
      })
      .overrideModule(RetainedScopeParentModule, {
        add: {
          exports: [RetainedScopeChildModule, ExtraExportModule],
        },
      });

    // Both lists register providers. Neither should restore the real child.
    expect(ngMocks.get(added)).toBe('added');
    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
    expect(
      ngMocks.get(ExtraExportModule) instanceof ExtraExportModule,
    ).toBe(true);
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('keeps new wrapper providers when TestBed imports the same mock after configuration', () => {
    const added = new InjectionToken<string>('added');
    @NgModule({ imports: [BaseModule] })
    class LateWrapperModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(BaseModule), LateWrapperModule],
    }).overrideModule(LateWrapperModule, {
      add: {
        imports: [
          [
            {
              ngModule: BaseModule,
              providers: [{ provide: added, useValue: 'added' }],
            },
          ],
        ],
      },
    });

    expect(ngMocks.get(added)).toBe('added');
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps the child mocked when TestBed adds its import and export', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class AddedChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class AddedParentModule {}

    TestBed.overrideModule(AddedParentModule, {
      add: {
        imports: [AddedChildModule],
        exports: [AddedChildModule],
      },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(AddedChildModule), AddedParentModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('applies a later provider override to the parent of a mocked import', () => {
    const added = new InjectionToken<string>('added');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class DirectChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [DirectChildModule] })
    class RealParentModule {}

    // The first override targets the original parent after its child has been mocked.
    TestBed.configureTestingModule({
      imports: [RealParentModule, MockModule(DirectChildModule)],
    }).overrideModule(RealParentModule, {
      add: { providers: [{ provide: added, useValue: 'added' }] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
    expect(ngMocks.get(added)).toBe('added');
  });

  it('applies a later provider override to the parent of an added mock import', () => {
    const added = new InjectionToken<string>('added');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LateChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class LateParentModule {}

    TestBed.overrideModule(LateParentModule, {
      add: { imports: [LateChildModule] },
    });
    TestBed.configureTestingModule({
      imports: [LateParentModule, MockModule(LateChildModule)],
    }).overrideModule(LateParentModule, {
      add: { providers: [{ provide: added, useValue: 'added' }] },
    });

    // Selecting the child mock must keep the original parent available for the later override.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
    expect(ngMocks.get(added)).toBe('added');
  });

  it('re-exports the mocked import when TestBed adds the export', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ExportedChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [ExportedChildModule] })
    class AddedExportParentModule {}

    TestBed.overrideModule(AddedExportParentModule, {
      add: { exports: [ExportedChildModule] },
    });
    TestBed.configureTestingModule({
      imports: [
        AddedExportParentModule,
        MockModule(ExportedChildModule),
      ],
    });

    // The re-export must use the same module as the import.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('re-exports the mocked import when TestBed adds the export after configuration', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LateExportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [LateExportChildModule] })
    class LateExportParentModule {}

    TestBed.configureTestingModule({
      imports: [
        LateExportParentModule,
        MockModule(LateExportChildModule),
      ],
    }).overrideModule(LateExportParentModule, {
      add: { exports: [LateExportChildModule, OtherModule] },
    });

    // Re-exported modules also contribute providers to the injector.
    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('drops the real dependency when TestBed removes both the import and its re-export', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'base',
        },
      ],
    })
    class ReexportedModule {}
    @NgModule({
      imports: [ReexportedModule],
      exports: [ReexportedModule],
    })
    class BarrelModule {}

    TestBed.overrideModule(BarrelModule, {
      remove: {
        imports: [ReexportedModule],
        exports: [ReexportedModule],
      },
    });
    TestBed.configureTestingModule({
      imports: [BarrelModule, MockModule(SiblingModule)],
    });

    expect(reads).toBe(0);
    expect(() => ngMocks.get(ReexportedModule)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('leaves the provider keys of a removed module unread', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class RemovedModule {}
    @NgModule({ imports: [RemovedModule] })
    class OwnerModule {}

    TestBed.overrideModule(OwnerModule, {
      remove: { imports: [RemovedModule] },
    });
    TestBed.configureTestingModule({
      imports: [OwnerModule, MockModule(SiblingModule)],
    });

    expect(reads).toBe(0);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('leaves provider keys unread when TestBed replaces the imports', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class ReplacedModule {}
    @NgModule({ imports: [ReplacedModule] })
    class ReplacedImportsModule {}

    TestBed.overrideModule(ReplacedImportsModule, {
      set: { imports: [] },
    });
    TestBed.configureTestingModule({
      imports: [ReplacedImportsModule, MockModule(SiblingModule)],
    });

    expect(reads).toBe(0);
    expect(() => ngMocks.get(ReplacedModule)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('skips a removed import of a globally kept module under a mocked root', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class RemovedGlobalImportModule {}
    @NgModule({ imports: [RemovedGlobalImportModule] })
    class KeptModule {}
    @NgModule({ imports: [KeptModule] })
    class RootModule {}

    ngMocks.globalKeep(KeptModule);
    try {
      TestBed.overrideModule(KeptModule, { set: { imports: [] } });

      // Check discovery before Angular creates the injector.
      const metadata = MockBuilder(null, RootModule).build();
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(ngMocks.get(KeptModule) instanceof KeptModule).toBe(
        true,
      );
      expect(() => ngMocks.get(RemovedGlobalImportModule)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(KeptModule);
    }
  });

  it('skips an import removed from the child of a globally kept module', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class RemovedNestedImportModule {}
    @NgModule({ imports: [RemovedNestedImportModule] })
    class KeptLeafModule {}
    @NgModule({ imports: [KeptLeafModule] })
    class GloballyKeptParentModule {}
    @NgModule({ imports: [GloballyKeptParentModule] })
    class MockedRootModule {}

    ngMocks.globalKeep(GloballyKeptParentModule);
    try {
      TestBed.overrideModule(KeptLeafModule, {
        set: { imports: [] },
      });

      // The leaf inherits its parent's keep setting during discovery.
      const metadata = MockBuilder(null, MockedRootModule).build();
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(
        ngMocks.get(KeptLeafModule) instanceof KeptLeafModule,
      ).toBe(true);
      expect(() => ngMocks.get(RemovedNestedImportModule)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(GloballyKeptParentModule);
    }
  });

  it('skips a removed import when a mocked sibling reaches the kept child first', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class RemovedSharedImportModule {}
    @NgModule({ imports: [RemovedSharedImportModule] })
    class SharedChildModule {}
    @NgModule({ imports: [SharedChildModule] })
    class MockedBranchModule {}
    @NgModule({ imports: [SharedChildModule] })
    class KeptBranchModule {}
    @NgModule({ imports: [MockedBranchModule, KeptBranchModule] })
    class SharedRootModule {}

    ngMocks.globalKeep(KeptBranchModule);
    try {
      TestBed.overrideModule(SharedChildModule, {
        set: { imports: [] },
      });

      // Both branches use the child selected by the kept branch.
      const metadata = MockBuilder(null, SharedRootModule).build();
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(
        ngMocks.get(SharedChildModule) instanceof SharedChildModule,
      ).toBe(true);
      expect(() => ngMocks.get(RemovedSharedImportModule)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(KeptBranchModule);
    }
  });

  it('uses the child override through a shared intermediate module', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class NestedChildModule {}
    @NgModule({ imports: [NestedChildModule] })
    class IntermediateModule {}
    @NgModule({ imports: [IntermediateModule] })
    class MockedIntermediateBranchModule {}
    @NgModule({ imports: [IntermediateModule] })
    class KeptIntermediateBranchModule {}
    @NgModule({
      imports: [
        MockedIntermediateBranchModule,
        KeptIntermediateBranchModule,
      ],
    })
    class IntermediateRootModule {}

    ngMocks.globalKeep(KeptIntermediateBranchModule);
    try {
      TestBed.overrideModule(NestedChildModule, {
        set: {
          providers: [{ provide: CONFIG, useValue: 'replacement' }],
        },
      });

      // The kept branch reaches the child through an import already seen on the mocked branch.
      const metadata = MockBuilder(
        null,
        IntermediateRootModule,
      ).build();
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(
        ngMocks.get(IntermediateModule) instanceof IntermediateModule,
      ).toBe(true);
      expect(ngMocks.get(CONFIG)).toBe('replacement');
    } finally {
      ngMocks.globalWipe(KeptIntermediateBranchModule);
    }
  });

  it('ignores an import added to the original child of a mocked module', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'added',
        },
      ],
    })
    class AddedNestedImportModule {}
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'leaf' }] })
    class MockedLeafModule {}
    @NgModule({ imports: [MockedLeafModule] })
    class MockedParentModule {}
    @NgModule({ imports: [MockedParentModule] })
    class KeptRootModule {}

    TestBed.overrideModule(MockedLeafModule, {
      add: { imports: [AddedNestedImportModule] },
    });

    // TestBed changes the original leaf. Its parent imports the generated mock.
    const metadata = MockBuilder()
      .keep(KeptRootModule)
      .mock(MockedParentModule)
      .build();
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(AddedNestedImportModule)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('reads only the replacement providers supplied by TestBed', () => {
    let reads = 0;
    const replacement = new InjectionToken<string>('replacement');
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return CONFIG;
          },
          useValue: 'removed',
        },
      ],
    })
    class ReplacedProvidersModule {}

    TestBed.overrideModule(ReplacedProvidersModule, {
      set: { providers: [{ provide: replacement, useValue: 'new' }] },
    });
    TestBed.configureTestingModule({
      imports: [ReplacedProvidersModule, MockModule(SiblingModule)],
    });

    expect(reads).toBe(0);
    expect(ngMocks.get(replacement)).toBe('new');
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps a TestBed addition when a mocked child changes the parent module', () => {
    @NgModule({})
    class ChildModule {}
    @NgModule({ imports: [ChildModule] })
    class AddedProvidersModule {}

    TestBed.overrideModule(AddedProvidersModule, {
      add: { providers: [{ provide: CONFIG, useValue: 'added' }] },
    });
    TestBed.configureTestingModule({
      imports: [AddedProvidersModule, MockModule(ChildModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('added');
  });

  it('keeps an explicitly requested mock pipe when TestBed removes a re-export', () => {
    @Pipe({
      name: 'privatePipe',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class PrivatePipe implements PipeTransform {
      public transform(value: string) {
        return 'real:' + value;
      }
    }
    @NgModule({ declarations: [PrivatePipe] })
    class PrivatePipeModule {}

    TestBed.overrideModule(PrivatePipeModule, {
      add: { exports: [SiblingModule] },
    });
    TestBed.configureTestingModule({
      imports: [PrivatePipeModule],
      declarations: [MockPipe(PrivatePipe, value => `mock:${value}`)],
    }).overrideModule(PrivatePipeModule, {
      remove: { exports: [SiblingModule] },
    });

    // The test template still needs the export that ng-mocks added for the private pipe.
    const fixture = MockRender("{{ 'value' | privatePipe }}");
    expect(ngMocks.formatText(fixture)).toBe('mock:value');
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('keeps the added declaration with its export when a child is mocked', () => {
    @Pipe({
      name: 'addedPipe',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class AddedPipe implements PipeTransform {
      public transform(value: string) {
        return value + '!';
      }
    }
    @NgModule({})
    class AddedDependencyModule {}
    @NgModule({ imports: [AddedDependencyModule] })
    class AddedDeclarationModule {}

    TestBed.overrideModule(AddedDeclarationModule, {
      add: { declarations: [AddedPipe], exports: [AddedPipe] },
    });
    TestBed.configureTestingModule({
      imports: [
        AddedDeclarationModule,
        MockModule(AddedDependencyModule),
      ],
    });

    const fixture = MockRender("{{ 'added' | addedPipe }}");
    expect(ngMocks.formatText(fixture)).toBe('added!');
  });

  it('keeps the replacement declaration with its export when a child is mocked', () => {
    @Pipe({
      name: 'originalPipe',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class OriginalPipe implements PipeTransform {
      public transform(value: string) {
        return value + '?';
      }
    }
    @Pipe({
      name: 'replacementPipe',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ReplacementPipe implements PipeTransform {
      public transform(value: string) {
        return value + '!';
      }
    }
    @NgModule({})
    class ReplacementDependencyModule {}
    @NgModule({
      imports: [ReplacementDependencyModule],
      declarations: [OriginalPipe],
      exports: [OriginalPipe],
    })
    class ReplacementDeclarationModule {}

    TestBed.overrideModule(ReplacementDeclarationModule, {
      set: {
        declarations: [ReplacementPipe],
        exports: [ReplacementPipe],
      },
    });
    TestBed.configureTestingModule({
      imports: [
        ReplacementDeclarationModule,
        MockModule(ReplacementDependencyModule),
      ],
      // Only the testing module should declare the original pipe now.
      declarations: [OriginalPipe],
    });

    const fixture = MockRender(
      "{{ 'set' | originalPipe | replacementPipe }}",
    );
    expect(ngMocks.formatText(fixture)).toBe('set?!');
  });

  it('keeps a shared provider when another real import survives', () => {
    TestBed.overrideModule(ParentModule, {
      remove: { imports: [configured] },
    });
    TestBed.configureTestingModule({
      imports: [ParentModule, BaseModule, MockModule(SiblingModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('sibling');
  });
});
