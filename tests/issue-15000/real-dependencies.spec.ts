import {
  forwardRef,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockedNgDefOf,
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

  it('keeps only dependencies that survive a queued repeated provider removal', () => {
    const shared = { provide: CONFIG, useValue: 'base' };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({ providers: [[shared, shared]] })
    class QueuedGroupModule {}

    TestBed.overrideModule(QueuedGroupModule, {
      remove: { providers: [copies] },
    });
    TestBed.configureTestingModule({
      imports: [SiblingModule, QueuedGroupModule],
    });
    const retained = ngMocks.get(CONFIG);
    TestBed.resetTestingModule();

    TestBed.overrideModule(QueuedGroupModule, {
      remove: { providers: [copies] },
    });
    TestBed.configureTestingModule({
      imports: [QueuedGroupModule, MockModule(SiblingModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe(
      retained === 'base' ? 'sibling' : '',
    );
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

  it('retains the latest imports when TestBed is configured again', () => {
    const added = new InjectionToken<string>('added');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ReconfiguredChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [ReconfiguredChildModule] })
    class ReconfiguredParentModule {}

    TestBed.overrideModule(ReconfiguredParentModule, {
      add: { providers: [{ provide: added, useValue: 'added' }] },
    });
    TestBed.configureTestingModule({
      imports: [
        MockModule(ReconfiguredChildModule),
        ReconfiguredParentModule,
      ],
    }).overrideModule(ReconfiguredParentModule, {
      set: { imports: [ReconfiguredChildModule, OtherModule] },
    });

    // Replaying the earlier override must preserve the later import.
    TestBed.configureTestingModule({ providers: [] });
    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
    expect(ngMocks.get(added)).toBe('added');
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('keeps new wrapper providers when TestBed imports the same mock before configuration', () => {
    const added = new InjectionToken<string>('added');
    @NgModule({ imports: [BaseModule] })
    class EarlyWrapperModule {}

    TestBed.overrideModule(EarlyWrapperModule, {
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
    TestBed.configureTestingModule({
      imports: [MockModule(BaseModule), EarlyWrapperModule],
    });

    // TestBed supplied the wrapper's provider separately from the mocked module.
    expect(ngMocks.get(added)).toBe('added');
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('selects a sibling mock added after a real module received its new import', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class AddedSiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class MixedParentModule {}
    @NgModule({})
    class OtherMockModule {}

    TestBed.configureTestingModule({
      imports: [MixedParentModule, MockModule(OtherMockModule)],
    }).overrideModule(MixedParentModule, {
      add: { imports: [AddedSiblingModule] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(AddedSiblingModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('selects a later mock for the import of an initially real TestBed', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class InitiallyRealChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class InitiallyRealModule {}

    TestBed.configureTestingModule({
      imports: [InitiallyRealModule],
    }).overrideModule(InitiallyRealModule, {
      add: { imports: [InitiallyRealChildModule] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(InitiallyRealChildModule)],
    });
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('selects a later mock for a nested initially real module', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class NestedRealChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class NestedRealModule {}
    @NgModule({ imports: [NestedRealModule] })
    class InitiallyRealRootModule {}

    TestBed.configureTestingModule({
      imports: [InitiallyRealRootModule],
    }).overrideModule(NestedRealModule, {
      add: { imports: [NestedRealChildModule] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(NestedRealChildModule)],
    });
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('applies a mock when TestBed adds a nested import after both configurations', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LaterChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class LaterNestedModule {}
    @NgModule({ imports: [LaterNestedModule] })
    class EarlierRootModule {}

    TestBed.configureTestingModule({ imports: [EarlierRootModule] });
    TestBed.configureTestingModule({
      imports: [MockModule(LaterChildModule)],
    });
    TestBed.overrideModule(LaterNestedModule, {
      add: { imports: [LaterChildModule] },
    });
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('removes a nested wrapper after a later configuration selects the child mock', () => {
    const extra = new InjectionToken<string>('extra');
    let constructions = 0;
    @NgModule({})
    class NestedWrapperChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class NestedWrapperModule {}
    @NgModule({ imports: [NestedWrapperModule] })
    class WrapperRootModule {}
    const wrapper = {
      ngModule: NestedWrapperChildModule,
      providers: [{ provide: extra, useValue: 'added' }],
    };

    TestBed.configureTestingModule({
      imports: [WrapperRootModule],
    }).overrideModule(NestedWrapperModule, {
      add: { imports: [wrapper] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(NestedWrapperChildModule)],
    });
    TestBed.overrideModule(NestedWrapperModule, {
      remove: { imports: [wrapper] },
    });
    expect(() => ngMocks.get(extra)).toThrow();
    expect(constructions).toBe(0);
  });

  it('reads a repeated wrapper once when TestBed adds it to the real parent', () => {
    let reads = 0;
    const added = new InjectionToken<string[]>('added');
    const wrapper = {
      ngModule: BaseModule,
      get providers() {
        reads += 1;
        return [
          { provide: added, useValue: String(reads), multi: true },
        ];
      },
    };
    @NgModule({})
    class RepeatedLateWrapperModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(BaseModule), RepeatedLateWrapperModule],
    }).overrideModule(RepeatedLateWrapperModule, {
      add: { imports: [wrapper, wrapper] },
    });
    expect(ngMocks.get(added)).toEqual(['1', '1']);
    expect(reads).toBe(1);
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

  it('applies overrides to a real module with its own mockOf function', () => {
    @NgModule({})
    class ApplicationModule {
      public static mockOf = Math.max;
    }

    TestBed.overrideModule(ApplicationModule, {
      add: { providers: [{ provide: CONFIG, useValue: 'added' }] },
    });
    TestBed.configureTestingModule({
      imports: [ApplicationModule, OtherModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('added');
    expect(ngMocks.get(OtherModule)).toBeDefined();
  });

  it('removes a wrapped import after its child module was mocked separately', () => {
    const wrapped = {
      ngModule: OtherModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    @NgModule({ imports: [wrapped] })
    class WrappedParentModule {}

    const child = MockModule(OtherModule);
    TestBed.configureTestingModule({
      imports: [child, WrappedParentModule],
    }).overrideModule(WrappedParentModule, {
      remove: { imports: [wrapped] },
    });

    // The explicit child remains. The removed wrapper must no longer contribute a provider.
    expect(ngMocks.get(child)).toBeDefined();
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('distinguishes original wrappers after TestBed replaces a generated import', () => {
    const first = {
      ngModule: OtherModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    const second = { ...first, marker: true };
    @NgModule({ imports: [OtherModule] })
    class WrappedImportsModule {}

    TestBed.configureTestingModule(
      MockBuilder()
        .keep(WrappedImportsModule)
        .mock(OtherModule)
        .build(),
    )
      .overrideModule(WrappedImportsModule, {
        set: { imports: [first, second] },
      })
      .overrideModule(WrappedImportsModule, {
        remove: { imports: [first] },
      });

    // TestBed compares the entire wrapper, including its extra field.
    expect(ngMocks.get(CONFIG)).toBe('configured');
  });

  it('distinguishes wrappers added to a generated module without original imports', () => {
    const added = new InjectionToken<string>('added');
    const first = {
      ngModule: OtherModule,
      providers: [{ provide: added, useValue: 'configured' }],
    };
    const second = { ...first, marker: true };
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(BaseModule)
        .exclude(CONFIG)
        .mock(OtherModule)
        .build(),
    )
      .overrideModule(BaseModule, {
        add: { imports: [first, second] },
      })
      .overrideModule(BaseModule, {
        remove: { imports: [first] },
      });

    expect(ngMocks.get(added)).toBe('configured');
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('keeps the original parent when a forward reference already exports its child', () => {
    @NgModule({
      imports: [OtherModule],
      exports: [forwardRef(() => OtherModule)],
    })
    class ExportParentModule {}

    const metadata = MockBuilder()
      .keep(ExportParentModule)
      .keep(OtherModule)
      .build();
    expect(metadata.imports).toContain(ExportParentModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(ExportParentModule)).toBeDefined();
  });

  it('keeps the resolved provider when TestBed imports a parent beside a mock', () => {
    let calls = 0;
    const provider = forwardRef(() => ({
      provide: CONFIG,
      useValue: ++calls === 1 ? 'configured' : 'different',
    }));
    @NgModule({ imports: [OtherModule], providers: [provider] })
    class MixedReferenceModule {}

    TestBed.configureTestingModule({
      imports: [MixedReferenceModule, MockModule(OtherModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(calls).toBe(1);
  });

  it('keeps the resolved provider when MockBuilder generates a parent class', () => {
    let calls = 0;
    const provider = forwardRef(() => ({
      provide: CONFIG,
      useValue: ++calls === 1 ? 'configured' : 'different',
    }));
    @NgModule({ imports: [OtherModule], providers: [provider] })
    class ForwardedParentModule {}

    const metadata = MockBuilder()
      .keep(ForwardedParentModule)
      .mock(OtherModule)
      .build();
    expect(calls).toBe(1);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(calls).toBe(1);
  });

  it('removes a wrapped import after MockBuilder excludes one of its providers', () => {
    const remaining = new InjectionToken<string>('remaining');
    const wrapped = {
      ngModule: OtherModule,
      providers: [
        { provide: CONFIG, useValue: 'configured' },
        { provide: remaining, useValue: 'remaining' },
      ],
    };
    @NgModule({ imports: [wrapped, BaseModule] })
    class BuilderParentModule {}

    TestBed.configureTestingModule(
      MockBuilder()
        .keep(BuilderParentModule)
        .mock(BaseModule)
        .exclude(CONFIG)
        .build(),
    ).overrideModule(BuilderParentModule, {
      remove: { imports: [wrapped] },
    });

    expect(() => ngMocks.get(remaining)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('applies a provider added between building and configuring a kept parent', () => {
    const added = new InjectionToken<string[]>('added');
    @NgModule({ imports: [BaseModule] })
    class PrebuiltParentModule {}

    const metadata = MockBuilder()
      .keep(PrebuiltParentModule)
      .mock(BaseModule)
      .build();

    // The parent already imports the mock. TestBed must apply the addition once.
    TestBed.overrideModule(PrebuiltParentModule, {
      add: {
        providers: [
          { provide: added, useValue: 'added', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(added)).toEqual(['added']);
    expect(ngMocks.get(CONFIG)).toBe('');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(added)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps the last provider set on the generated parent before configuration', () => {
    @NgModule({
      imports: [OtherModule],
      providers: [{ provide: CONFIG, useValue: 'original' }],
    })
    class QueuedParentModule {}

    const metadata = MockBuilder()
      .keep(QueuedParentModule)
      .mock(OtherModule)
      .build();
    let selected: typeof QueuedParentModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof QueuedParentModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    // TestBed learns which subclass represents the parent only during configuration.
    TestBed.overrideModule(QueuedParentModule, {
      set: { providers: [{ provide: CONFIG, useValue: 'first' }] },
    }).overrideModule(selected, {
      set: { providers: [{ provide: CONFIG, useValue: 'last' }] },
    });
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('last');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('original');
  });

  it('removes a remapped import directly before configuring the generated parent', () => {
    @NgModule({ imports: [OtherModule] })
    class QueuedImportModule {}

    const metadata = MockBuilder()
      .keep(QueuedImportModule)
      .mock(OtherModule)
      .build();
    let selected: typeof QueuedImportModule | undefined;
    let child: typeof OtherModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof QueuedImportModule) {
        selected = entry;
      } else if (isMockedNgDefOf(entry, OtherModule, 'm')) {
        child = entry;
      }
    }
    if (!selected || !child) {
      throw new Error('Expected the generated parent and child');
    }
    const extra = { provide: CONFIG, useValue: 'added' };
    TestBed.overrideModule(QueuedImportModule, {
      add: {
        imports: [{ ngModule: OtherModule, providers: [extra] }],
      },
    }).overrideModule(selected, {
      remove: { imports: [{ ngModule: child, providers: [extra] }] },
    });
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('preserves queued multi provider order when the original parent comes first', () => {
    const multi = new InjectionToken<string[]>('multi');
    @NgModule({ imports: [OtherModule] })
    class OriginalFirstModule {}

    const metadata = MockBuilder()
      .keep(OriginalFirstModule)
      .mock(OtherModule)
      .build();
    let selected: typeof OriginalFirstModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof OriginalFirstModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    TestBed.overrideModule(OriginalFirstModule, {
      add: {
        providers: [
          { provide: multi, useValue: 'original', multi: true },
        ],
      },
    }).overrideModule(selected, {
      add: {
        providers: [
          { provide: multi, useValue: 'generated', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(multi)).toEqual(['original', 'generated']);
  });

  it('preserves queued multi provider order when the generated parent comes first', () => {
    const multi = new InjectionToken<string[]>('multi');
    @NgModule({ imports: [OtherModule] })
    class GeneratedFirstModule {}

    const metadata = MockBuilder()
      .keep(GeneratedFirstModule)
      .mock(OtherModule)
      .build();
    let selected: typeof GeneratedFirstModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof GeneratedFirstModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    TestBed.overrideModule(selected, {
      add: {
        providers: [
          { provide: multi, useValue: 'generated', multi: true },
        ],
      },
    }).overrideModule(GeneratedFirstModule, {
      add: {
        providers: [
          { provide: multi, useValue: 'original', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(multi)).toEqual(['generated', 'original']);
  });

  it('keeps a filtered group across removals on the original and generated parents', () => {
    const multi = new InjectionToken<string[]>('multi');
    const first = { provide: multi, useValue: 'first', multi: true };
    const second = { ...first, useValue: 'second' };
    const extra = { provide: CONFIG, useValue: 'ignored' };
    @NgModule({
      imports: [OtherModule],
      providers: [
        [first],
        [first, extra],
        [second],
        { ...first, useValue: 'kept' },
      ],
    })
    class FilteredGroupModule {}

    const metadata = MockBuilder()
      .keep(FilteredGroupModule)
      .mock(OtherModule)
      .exclude(CONFIG)
      .build();
    let selected: typeof FilteredGroupModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof FilteredGroupModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    TestBed.configureTestingModule(metadata)
      .overrideModule(FilteredGroupModule, {
        remove: { providers: [[first]] },
      })
      .overrideModule(selected, {
        remove: { providers: [[second]] },
      });
    expect(ngMocks.get(multi)).toEqual(['first', 'kept']);
  });

  it('matches TestBed when removing a repeated export from a generated parent', () => {
    @NgModule({ imports: [OtherModule] })
    class ExportModule {}

    const inner = [SiblingModule];
    const group = [inner, inner];
    const copy = [[SiblingModule], [SiblingModule]];
    TestBed.configureTestingModule({
      imports: [BaseModule, ExportModule],
    })
      .overrideModule(ExportModule, { set: { exports: [group] } })
      .overrideModule(ExportModule, { remove: { exports: [copy] } });
    const expected = ngMocks.get(CONFIG);
    TestBed.resetTestingModule();

    const metadata = MockBuilder()
      .keep(BaseModule)
      .keep(ExportModule)
      .mock(OtherModule)
      .build();
    let selected: typeof ExportModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof ExportModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    TestBed.configureTestingModule(metadata)
      .overrideModule(selected, { set: { exports: [group] } })
      .overrideModule(selected, { remove: { exports: [copy] } });
    expect(ngMocks.get(CONFIG)).toBe(expected);
  });

  it('keeps a copied group separate from an earlier removal on the original parent', () => {
    const multi = new InjectionToken<string[]>('multi');
    const shared = {
      provide: multi,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    const kept = { ...shared, useValue: 'kept' };
    const extra = { provide: CONFIG, useValue: 'ignored' };
    @NgModule({
      imports: [OtherModule],
      providers: [[shared, shared], [...copies, extra], kept],
    })
    class MixedRemovalModule {}

    // TestBed compares the direct removal with the group after the exclusion.
    TestBed.configureTestingModule({ imports: [OtherModule] })
      .overrideModule(OtherModule, {
        set: { providers: [copies, kept] },
      })
      .overrideModule(OtherModule, {
        remove: { providers: [[shared, shared]] },
      });
    const expected = ngMocks.get(multi);
    TestBed.resetTestingModule();

    const metadata = MockBuilder()
      .keep(MixedRemovalModule)
      .mock(OtherModule)
      .exclude(CONFIG)
      .build();
    let selected: typeof MixedRemovalModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof MixedRemovalModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    TestBed.configureTestingModule(metadata)
      .overrideModule(MixedRemovalModule, {
        remove: { providers: [copies] },
      })
      .overrideModule(selected, {
        remove: { providers: [[shared, shared]] },
      });
    expect(ngMocks.get(multi)).toEqual(expected);
  });

  describe('direct removals after an original provider group removal', () => {
    const multi = new InjectionToken<string[]>('multi');
    const first = { provide: multi, useValue: 'first', multi: true };
    const second = { ...first, useValue: 'second' };
    const extra = { provide: CONFIG, useValue: 'ignored' };
    const group = [first, extra];
    @NgModule({
      imports: [OtherModule],
      providers: [
        group,
        [second, extra],
        { ...first, useValue: 'kept' },
      ],
    })
    class RemovedGroupModule {}

    let selected: typeof RemovedGroupModule;
    beforeEach(() => {
      const metadata = MockBuilder()
        .keep(RemovedGroupModule)
        .mock(OtherModule)
        .exclude(CONFIG)
        .build();
      TestBed.configureTestingModule(metadata).overrideModule(
        RemovedGroupModule,
        { remove: { providers: [group] } },
      );
      for (const entry of metadata.imports!) {
        if (entry.prototype instanceof RemovedGroupModule) {
          selected = entry;
          return;
        }
      }
      throw new Error('Expected a generated parent module');
    });

    it('removes the resolved group', () => {
      TestBed.overrideModule(selected, {
        remove: { providers: [[second]] },
      });
      expect(ngMocks.get(multi)).toEqual(['kept']);
    });

    it('keeps the resolved group when the removal still includes the excluded token', () => {
      TestBed.overrideModule(selected, {
        remove: { providers: [[second, extra]] },
      });
      expect(ngMocks.get(multi)).toEqual(['second', 'kept']);
    });

    it('matches TestBed when removing copies of repeated providers set directly', () => {
      const providers = [
        [second, second],
        { ...first, useValue: 'kept' },
      ];
      const copies = [{ ...second }, { ...second }];
      TestBed.overrideModule(selected, {
        set: { providers },
      }).overrideModule(selected, {
        remove: { providers: [copies] },
      });
      const actual = ngMocks.get(multi);
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({ imports: [OtherModule] })
        .overrideModule(OtherModule, { set: { providers } })
        .overrideModule(OtherModule, {
          remove: { providers: [copies] },
        });
      expect(actual).toEqual(ngMocks.get(multi));
    });
  });

  it('keeps a direct provider addition when removing another provider through the original module', () => {
    const added = new InjectionToken<string>('added');
    const original = { provide: CONFIG, useValue: 'configured' };
    @NgModule({ imports: [OtherModule], providers: [original] })
    class DirectParentModule {}

    const metadata = MockBuilder()
      .keep(DirectParentModule)
      .mock(OtherModule)
      .build();
    let selected: typeof DirectParentModule | undefined;
    for (const entry of metadata.imports!) {
      if (entry.prototype instanceof DirectParentModule) {
        selected = entry;
        break;
      }
    }
    if (!selected) {
      throw new Error('Expected a generated parent module');
    }

    const transient = {
      provide: new InjectionToken<string>('transient'),
      useValue: 'transient',
    };
    TestBed.configureTestingModule(metadata)
      .overrideModule(DirectParentModule, {
        add: { providers: [transient] },
      })
      .overrideModule(selected, {
        remove: { providers: [transient] },
        add: { providers: [{ provide: added, useValue: 'added' }] },
      })
      .overrideModule(DirectParentModule, {
        remove: { providers: [original] },
      });

    expect(ngMocks.get(added)).toBe('added');
    expect(() => ngMocks.get(transient.provide)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    TestBed.resetTestingModule();

    // Reusing the generated class must start with the original list.
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(added)).toThrow();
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

  it('keeps the child mocked when its parent gains an import after configuration', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ConfiguredChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class ConfiguredParentModule {}

    TestBed.configureTestingModule({
      imports: [
        MockModule(ConfiguredChildModule),
        ConfiguredParentModule,
      ],
    }).overrideModule(ConfiguredParentModule, {
      add: {
        imports: [ConfiguredChildModule],
        exports: [ConfiguredChildModule],
      },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(constructions).toBe(0);
  });

  it('keeps a late import mocked on an unchanged nested parent', () => {
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class NestedLateChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class NestedLateParentModule {}
    @NgModule({ imports: [NestedLateParentModule] })
    class NestedLateRootModule {}

    TestBed.configureTestingModule({
      imports: [
        MockModule(NestedLateChildModule),
        NestedLateRootModule,
      ],
    }).overrideModule(NestedLateParentModule, {
      add: { imports: [NestedLateChildModule] },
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
