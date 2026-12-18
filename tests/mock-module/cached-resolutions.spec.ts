import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockModule,
  MockRender,
  NG_MOCKS,
  ngMocks,
} from 'ng-mocks';

@Pipe({
  name: 'cachedResolution',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@NgModule({ declarations: [LeafPipe], exports: [LeafPipe] })
class LeafModule {}

@NgModule({ imports: [LeafModule], exports: [LeafModule] })
class CachedModule {}

@NgModule({ imports: [CachedModule], exports: [LeafPipe] })
class ProbeModule {}

@NgModule({ imports: [LeafModule, CachedModule] })
class SiblingModule {}

@NgModule({ imports: [LeafModule], exports: [LeafPipe] })
class DirectProbeModule {}

@NgModule({ imports: [LeafModule], providers: [LeafPipe] })
class ProviderProbeModule {}

@NgModule({ imports: [LeafModule], providers: [LeafPipe] })
class SecondProviderProbeModule {}

@Component({
  selector: 'cached-resolutions-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: "{{ 'value' | cachedResolution }}",
})
class HostComponent {}

@NgModule({ declarations: [HostComponent], imports: [LeafModule] })
class HostModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('MockModule:cached resolutions', () => {
  afterEach(() => {
    ngMocks.globalWipe(LeafModule);
    ngMocks.globalWipe(LeafPipe);
  });

  it('resolves a shared import and re-export once in a direct MockModule call', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return LeafModule;
    });
    @NgModule({ imports: [dependency], exports: [dependency] })
    class ForwardedModule {}

    ngMocks.globalKeep(LeafModule);
    const mock = MockModule(ForwardedModule);
    expect(reads).toBe(1);
    expect(MockModule(ForwardedModule)).toBe(mock);
    expect(reads).toBe(1);

    TestBed.configureTestingModule({ imports: [mock] });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('leaves a cached forward reference idle when TestBed overrides another module', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return LeafModule;
    });
    @NgModule({ imports: [dependency] })
    class UnrelatedForwardedModule {}
    @NgModule({})
    class OtherModule {}

    const cached = MockModule(UnrelatedForwardedModule);
    MockModule(OtherModule);
    expect(reads).toBe(1);

    // Invalidating OtherModule must not resolve the unrelated import again.
    TestBed.overrideModule(OtherModule, {
      add: { providers: [{ provide: 'flag', useValue: 'added' }] },
    });
    expect(reads).toBe(1);
    expect(MockModule(UnrelatedForwardedModule)).toBe(cached);
    expect(reads).toBe(1);
  });

  it('resolves a reference shared by a direct wrapper and its provider token once', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return LeafModule;
    });

    const mock = MockModule({
      ngModule: dependency,
      providers: [{ provide: dependency, useValue: 'provided' }],
    });

    expect(reads).toBe(1);
    expect(mock.ngModule).toBe(MockModule(LeafModule));
    expect(mock.providers!.length).toBe(1);
  });

  it('re-exports a real pipe from a previously generated module mock', () => {
    ngMocks.globalKeep(LeafModule);
    const cached = MockModule(CachedModule);
    expect(cached).not.toBe(CachedModule);
    expect(MockModule(CachedModule)).toBe(cached);

    // The re-export must resolve to the same pipe as the cached import.
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('honors an explicit mock request before a parent selects the kept import', () => {
    ngMocks.globalKeep(LeafModule);
    const direct = MockModule(LeafModule);
    expect(direct).not.toBe(LeafModule);
    TestBed.configureTestingModule({
      imports: [MockModule(CachedModule)],
    });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('reuses a globally kept import on a direct lookup and a later import', () => {
    ngMocks.globalKeep(LeafModule);
    MockModule(CachedModule);

    expect(MockModule(LeafModule)).toBe(LeafModule);
    TestBed.configureTestingModule({
      imports: [MockModule(ProviderProbeModule)],
    });
    expect(ngMocks.get(LeafPipe).transform('value')).toBe(
      'real:value',
    );
  });

  it('retains the kept providers on a direct lookup of a generated import', () => {
    const CONFIG = new InjectionToken<string>('config');
    class ChildService {
      public value(): string {
        return 'real';
      }
    }
    @NgModule({
      providers: [
        ChildService,
        { provide: CONFIG, useValue: 'real' },
      ],
    })
    class DirectKeptModule {}
    @NgModule({ imports: [DirectKeptModule] })
    class DirectParentModule {}

    ngMocks.globalKeep(DirectKeptModule);
    ngMocks.globalExclude(CONFIG);
    try {
      MockModule(DirectParentModule);
      const direct = MockModule(DirectKeptModule);
      TestBed.configureTestingModule({ imports: [direct] });
      expect(direct.prototype instanceof DirectKeptModule).toBe(true);
      expect(ngMocks.get(ChildService).value()).toBe('real');
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(DirectKeptModule);
    }
  });

  it('keeps an overridden import on a direct lookup and after reset', () => {
    const FLAG = new InjectionToken<string>('flag');
    ngMocks.globalKeep(LeafModule);
    MockModule(CachedModule);
    TestBed.overrideModule(LeafModule, {
      add: { providers: [{ provide: FLAG, useValue: 'added' }] },
    });

    // The parent already selected the real module. TestBed updates it in place.
    const direct = MockModule(LeafModule);
    TestBed.configureTestingModule({ imports: [direct] });
    expect(direct).toBe(LeafModule);
    expect(ngMocks.get(FLAG)).toBe('added');

    TestBed.resetTestingModule();
    const next = MockModule(LeafModule);
    TestBed.configureTestingModule({ imports: [next] });
    expect(next).toBe(LeafModule);
    expect(() => ngMocks.get(FLAG)).toThrow();
  });

  it('overrides a previously kept import after its global registration expires', () => {
    const FLAG = new InjectionToken<string>('flag');
    ngMocks.globalKeep(LeafModule);
    MockModule(CachedModule);
    const direct = MockModule(LeafModule);
    expect(direct).toBe(LeafModule);
    ngMocks.globalWipe(LeafModule);

    // TestBed still owns the original class after the module cache was cleared.
    TestBed.configureTestingModule({
      imports: [direct],
    }).overrideModule(LeafModule, {
      add: { providers: [{ provide: FLAG, useValue: 'added' }] },
    });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.get(FLAG)).toBe('added');
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('registers a mocked import once when TestBed overrides the original module', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    @NgModule({
      providers: [{ provide: MULTI, useValue: 'leaf', multi: true }],
    })
    class MultiModule {}
    @NgModule({ imports: [MultiModule] })
    class MultiParentModule {}

    ngMocks.globalKeep(MULTI);
    try {
      const parent = MockModule(MultiParentModule);
      const child = MockModule(MultiModule);
      TestBed.overrideModule(MultiModule, {
        add: {
          providers: [
            { provide: MULTI, useValue: 'added', multi: true },
          ],
        },
      });

      // A second mock class would register the same multi provider twice.
      const direct = MockModule(MultiModule);
      TestBed.configureTestingModule({ imports: [parent, direct] });
      expect(ngMocks.get(MULTI)).toEqual(['leaf']);
      expect(direct).toBe(child);

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [parent, MockModule(MultiModule)],
      });
      expect(ngMocks.get(MULTI)).toEqual(['leaf']);
    } finally {
      ngMocks.globalWipe(MULTI);
    }
  });

  it('reuses the parent when TestBed adds a provider to an unchanged kept import', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class KeptChildModule {}
    @NgModule({
      imports: [KeptChildModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class KeptMultiParentModule {}

    ngMocks.globalKeep(KeptChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(KeptMultiParentModule);
      TestBed.overrideModule(KeptChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // TestBed updates the original child. A second parent class would register MULTI twice.
      const second = MockModule(KeptMultiParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(KeptMultiParentModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(next).toBe(first);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(KeptChildModule);
    }
  });

  it('refreshes a forwarded import when TestBed only adds a provider', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class EarlierImportModule {}
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'new' }] })
    class CurrentImportModule {}
    let target = EarlierImportModule;
    @NgModule({ imports: [forwardRef(() => target)] })
    class RetargetedKeptModule {}
    @NgModule({ imports: [RetargetedKeptModule] })
    class RetargetedRootModule {}

    ngMocks.globalKeep(RetargetedKeptModule);
    ngMocks.globalMock(EarlierImportModule);
    try {
      MockModule(RetargetedRootModule);
      // The generated subclass still imports the first mock.
      target = CurrentImportModule;
      TestBed.overrideModule(RetargetedKeptModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(RetargetedRootModule)],
      });

      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(CONFIG)).toBe('new');
    } finally {
      ngMocks.globalWipe(EarlierImportModule);
      ngMocks.globalWipe(RetargetedKeptModule);
    }
  });

  it('registers the parent once when it also mocks a value provider', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class RetainedValueChildModule {}
    @NgModule({
      imports: [RetainedValueChildModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
        { provide: CONFIG, useValue: 'real' },
      ],
    })
    class RetainedValueParentModule {}

    ngMocks.globalKeep(RetainedValueChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(RetainedValueParentModule);
      TestBed.overrideModule(RetainedValueChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // Rebuilding the same CONFIG mock must not register MULTI twice.
      const second = MockModule(RetainedValueParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(RetainedValueParentModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(next).toBe(first);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(RetainedValueChildModule);
    }
  });

  it('registers the parent once when it provides a pipe from a kept import', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({
      imports: [LeafModule],
      providers: [
        LeafPipe,
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class RetainedPipeParentModule {}

    ngMocks.globalKeep(LeafModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(RetainedPipeParentModule);
      TestBed.overrideModule(LeafModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // The bare provider still uses the real pipe from the same import.
      const second = MockModule(RetainedPipeParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(LeafPipe).transform('value')).toBe(
        'real:value',
      );
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(RetainedPipeParentModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(ngMocks.get(LeafPipe).transform('value')).toBe(
        'real:value',
      );
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(next).toBe(first);
    } finally {
      ngMocks.globalWipe(MULTI);
    }
  });

  it('registers a kept multi value once when it references a mocked pipe', () => {
    // View Engine copies object literals during compilation. A class instance retains its identity.
    class PipeReference {
      public constructor(public pipe: typeof LeafPipe) {}
    }
    const MULTI = new InjectionToken<PipeReference[]>('multi');
    const FLAG = new InjectionToken<string>('flag');
    const value = new PipeReference(LeafPipe);
    @NgModule({})
    class RemappedValueChildModule {}
    @NgModule({
      imports: [RemappedValueChildModule, LeafModule],
      providers: [{ provide: MULTI, useValue: value, multi: true }],
    })
    class RemappedValueParentModule {}

    ngMocks.globalKeep(RemappedValueChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(RemappedValueParentModule);
      TestBed.overrideModule(RemappedValueChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // Both builds remap the value to the same pipe without changing the source.
      const second = MockModule(RemappedValueParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      const pipe = getMockedNgDefOf(LeafPipe, 'p');
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(MULTI)).toEqual([new PipeReference(pipe)]);
      expect(value.pipe).toBe(LeafPipe);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(RemappedValueParentModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual([new PipeReference(pipe)]);
      expect(next).toBe(first);

      // The cache must still track the copy installed on the reused class.
      ngMocks.get(MULTI)[0].pipe = LeafPipe;
      TestBed.resetTestingModule();
      const restored = MockModule(RemappedValueParentModule);
      expect(restored).not.toBe(next);
      TestBed.configureTestingModule({ imports: [restored] });
      expect(ngMocks.get(MULTI)).toEqual([new PipeReference(pipe)]);
      expect(value.pipe).toBe(LeafPipe);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(RemappedValueChildModule);
    }
  });

  it('registers the parent once when it also imports a mocked wrapper', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class RetainedWrapperChildModule {}
    @NgModule({})
    class RetainedWrapperImportModule {}
    @NgModule({
      imports: [
        RetainedWrapperChildModule,
        { ngModule: RetainedWrapperImportModule, providers: [] },
      ],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class RetainedWrapperParentModule {}

    ngMocks.globalKeep(RetainedWrapperChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(RetainedWrapperParentModule);
      TestBed.overrideModule(RetainedWrapperChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // The wrapper still selects the same module and providers.
      const second = MockModule(RetainedWrapperParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(RetainedWrapperChildModule);
    }
  });

  it('updates a wrapper token while refreshing a kept sibling', () => {
    const FIRST = new InjectionToken<string>('first');
    const SECOND = new InjectionToken<string>('second');
    const FLAG = new InjectionToken<string>('flag');
    const provider = { provide: FIRST, useValue: 'real' };
    @NgModule({})
    class ChangedTokenChildModule {}
    @NgModule({})
    class ChangedTokenImportModule {}
    @NgModule({
      imports: [
        ChangedTokenChildModule,
        { ngModule: ChangedTokenImportModule, providers: [provider] },
      ],
    })
    class ChangedTokenParentModule {}

    ngMocks.globalKeep(ChangedTokenChildModule);
    try {
      const first = MockModule(ChangedTokenParentModule);
      TestBed.overrideModule(ChangedTokenChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // The wrapper and its recipe still have the same object identities.
      provider.provide = SECOND;
      const second = MockModule(ChangedTokenParentModule);
      TestBed.configureTestingModule({ imports: [second] });
      expect(second).not.toBe(first);
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(SECOND)).toBe('');
      expect(() => ngMocks.get(FIRST)).toThrow();
    } finally {
      ngMocks.globalWipe(ChangedTokenChildModule);
    }
  });

  it('reuses the parent when TestBed adds a real import to an unchanged kept module', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: FLAG, useValue: 'added' }] })
    class AddedModule {}
    @NgModule({})
    class RealChildModule {}
    @NgModule({
      imports: [RealChildModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class RealImportParentModule {}

    ngMocks.globalKeep(RealChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(RealImportParentModule);
      TestBed.overrideModule(RealChildModule, {
        add: { imports: [AddedModule] },
      });

      // Both parents import the original child. Its new import must not duplicate MULTI.
      const second = MockModule(RealImportParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(RealImportParentModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(next).toBe(first);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(RealChildModule);
    }
  });

  it('registers the parent once when TestBed updates a leaf of a generated kept module', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class RetainedLeafModule {}
    @NgModule({
      imports: [RetainedLeafModule],
      providers: [{ provide: CONFIG, useValue: 'real' }],
    })
    class RetainedMiddleModule {}
    @NgModule({
      imports: [RetainedMiddleModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class RetainedRootModule {}

    ngMocks.globalKeep(RetainedMiddleModule);
    ngMocks.globalKeep(MULTI);
    ngMocks.globalExclude(CONFIG);
    try {
      // Only the middle module needs a subclass to exclude CONFIG.
      const first = MockModule(RetainedRootModule);
      TestBed.overrideModule(RetainedLeafModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      const second = MockModule(RetainedRootModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(RetainedRootModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(next).toBe(first);
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(RetainedMiddleModule);
    }
  });

  it('registers the parent once when a kept module groups its imports and providers', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({})
    class GroupedLeafModule {}
    @NgModule({
      imports: [[GroupedLeafModule]],
      providers: [[{ provide: CONFIG, useValue: 'real' }]],
    })
    class GroupedMiddleModule {}
    @NgModule({
      imports: [GroupedMiddleModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class GroupedRootModule {}

    ngMocks.globalKeep(GroupedMiddleModule);
    ngMocks.globalKeep(MULTI);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(GroupedRootModule);
      TestBed.overrideModule(GroupedLeafModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });

      // Rebuilding the groups leaves the same import and an empty provider group.
      const second = MockModule(GroupedRootModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(second).toBe(first);

      TestBed.resetTestingModule();
      const next = MockModule(GroupedRootModule);
      TestBed.configureTestingModule({ imports: [first, next] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(next).toBe(first);
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(GroupedMiddleModule);
    }
  });

  it('updates a cached parent when TestBed overrides a kept import and resets', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ConfiguredModule {}
    @NgModule({ imports: [ConfiguredModule] })
    class ParentModule {}

    ngMocks.globalKeep(ConfiguredModule);
    // Excluding CONFIG makes the kept import use a generated module.
    ngMocks.globalExclude(CONFIG);
    try {
      const original = MockModule(ParentModule);
      expect(MockModule(ParentModule)).toBe(original);

      TestBed.overrideModule(ConfiguredModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(ParentModule)],
      });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(ConfiguredModule);
    }
  });

  it('applies a late override to a kept child of a direct module mock', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class KeptNestedChildModule {}
    @NgModule({ imports: [KeptNestedChildModule] })
    class KeptNestedRootModule {}

    ngMocks.globalKeep(KeptNestedChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      // The exclusion gives the child a generated subclass in the active parent.
      const parent = MockModule(KeptNestedRootModule);
      TestBed.configureTestingModule({
        imports: [parent],
      }).overrideModule(KeptNestedChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      expect(() => ngMocks.get(CONFIG)).toThrow();
      expect(ngMocks.get(FLAG)).toBe('added');

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ imports: [parent] });
      expect(() => ngMocks.get(FLAG)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(KeptNestedChildModule);
    }
  });

  it('uses a sibling mock when TestBed queues an import before configuration', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class QueuedSiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class QueuedSiblingKeptModule {}
    @NgModule({ imports: [QueuedSiblingKeptModule] })
    class QueuedSiblingRootModule {}

    ngMocks.globalKeep(QueuedSiblingKeptModule);
    try {
      // TestBed learns about both mocks only after it queues the import.
      const parent = MockModule(QueuedSiblingRootModule);
      const sibling = MockModule(QueuedSiblingModule);
      TestBed.overrideModule(QueuedSiblingKeptModule, {
        add: { imports: [QueuedSiblingModule] },
      });
      TestBed.configureTestingModule({ imports: [parent, sibling] });

      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(QueuedSiblingKeptModule);
    }
  });

  it('uses a sibling mock from the next TestBed configuration for a queued import', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LaterSiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class LaterSiblingKeptModule {}
    @NgModule({ imports: [LaterSiblingKeptModule] })
    class LaterSiblingRootModule {}

    ngMocks.globalKeep(LaterSiblingKeptModule);
    try {
      const parent = MockModule(LaterSiblingRootModule);
      const sibling = MockModule(LaterSiblingModule);
      TestBed.overrideModule(LaterSiblingKeptModule, {
        add: { imports: [LaterSiblingModule] },
      });
      TestBed.configureTestingModule({ imports: [parent] });
      TestBed.configureTestingModule({ imports: [sibling] });
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(LaterSiblingKeptModule);
    }
  });

  it('remaps a generated import when a later configuration adds its sibling mock', () => {
    const CONFIG = new InjectionToken<string>('config');
    const EXCLUDED = new InjectionToken<string>('excluded');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LaterMockModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({
      providers: [{ provide: EXCLUDED, useValue: 'real' }],
    })
    class LaterKeptModule {}
    @NgModule({ imports: [LaterKeptModule] })
    class LaterRootModule {}

    ngMocks.globalKeep(LaterKeptModule);
    ngMocks.globalExclude(EXCLUDED);
    try {
      const parent = MockModule(LaterRootModule);
      const sibling = MockModule(LaterMockModule);
      TestBed.overrideModule(LaterKeptModule, {
        add: { imports: [LaterMockModule] },
      });
      TestBed.configureTestingModule({ imports: [parent] });
      TestBed.configureTestingModule({ imports: [sibling] });
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(() => ngMocks.get(EXCLUDED)).toThrow();
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(EXCLUDED);
      ngMocks.globalWipe(LaterKeptModule);
    }
  });

  it('remaps an import already built into a generated module when its mock arrives later', () => {
    const EXCLUDED = new InjectionToken<string>('excluded');
    let constructions = 0;
    @NgModule({})
    class BuiltSiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({
      providers: [{ provide: EXCLUDED, useValue: 'real' }],
    })
    class BuiltKeptModule {}
    @NgModule({ imports: [BuiltKeptModule] })
    class BuiltRootModule {}

    ngMocks.globalKeep(BuiltKeptModule);
    ngMocks.globalExclude(EXCLUDED);
    try {
      const sibling = MockModule(BuiltSiblingModule);
      TestBed.overrideModule(BuiltKeptModule, {
        add: { imports: [BuiltSiblingModule] },
      });
      const parent = MockModule(BuiltRootModule);
      TestBed.configureTestingModule({ imports: [parent] });
      TestBed.configureTestingModule({ imports: [sibling] });
      expect(() => ngMocks.get(EXCLUDED)).toThrow();
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(EXCLUDED);
      ngMocks.globalWipe(BuiltKeptModule);
    }
  });

  it('uses a sibling mock when TestBed adds its import to a kept child', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LateSiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class LateSiblingKeptModule {}
    @NgModule({ imports: [LateSiblingKeptModule] })
    class LateSiblingRootModule {}

    ngMocks.globalKeep(LateSiblingKeptModule);
    try {
      TestBed.configureTestingModule({
        imports: [
          MockModule(LateSiblingRootModule),
          MockModule(LateSiblingModule),
        ],
      }).overrideModule(LateSiblingKeptModule, {
        add: { imports: [LateSiblingModule] },
      });

      // The later mock can hide the real provider even if Angular created both modules.
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(LateSiblingKeptModule);
    }
  });

  it('registers a queued multi provider once when importing both builds together', () => {
    const CONFIG = new InjectionToken<string>('config');
    const MULTI = new InjectionToken<string[]>('multi');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class QueuedMultiChildModule {}
    @NgModule({ imports: [QueuedMultiChildModule] })
    class QueuedMultiParentModule {}

    ngMocks.globalKeep(QueuedMultiChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(QueuedMultiParentModule);
      TestBed.overrideModule(QueuedMultiChildModule, {
        add: {
          providers: [
            { provide: MULTI, useValue: 'added', multi: true },
          ],
        },
      });
      const second = MockModule(QueuedMultiParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(ngMocks.get(MULTI)).toEqual(['added']);
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(QueuedMultiChildModule);
    }
  });

  it('matches a native group removal when importing both parent builds', () => {
    const CONFIG = new InjectionToken<string>('config');
    const MULTI = new InjectionToken<string[]>('multi');
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copy = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [shared, shared],
        { provide: CONFIG, useValue: 'real' },
        { provide: MULTI, useValue: 'kept', multi: true },
      ],
    })
    class GroupRemovalChildModule {}
    @NgModule({ imports: [GroupRemovalChildModule] })
    class GroupRemovalParentModule {}

    TestBed.configureTestingModule({
      imports: [GroupRemovalParentModule],
    }).overrideModule(GroupRemovalChildModule, {
      remove: { providers: [copy] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    ngMocks.globalKeep(GroupRemovalChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(GroupRemovalParentModule);
      TestBed.overrideModule(GroupRemovalChildModule, {
        remove: { providers: [copy] },
      });
      const second = MockModule(GroupRemovalParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(MULTI)).toEqual(expected);
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(GroupRemovalChildModule);
    }
  });

  it('registers a queued group of multi providers once across both parent builds', () => {
    const CONFIG = new InjectionToken<string>('config');
    const MULTI = new InjectionToken<string[]>('multi');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class QueuedGroupChildModule {}
    @NgModule({ imports: [QueuedGroupChildModule] })
    class QueuedGroupParentModule {}

    ngMocks.globalKeep(QueuedGroupChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(QueuedGroupParentModule);
      TestBed.overrideModule(QueuedGroupChildModule, {
        add: {
          providers: [
            [{ provide: MULTI, useValue: 'added', multi: true }],
          ],
        },
      });
      const second = MockModule(QueuedGroupParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(MULTI)).toEqual(['added']);
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(QueuedGroupChildModule);
    }
  });

  it('registers a queued group with a forwarded provider once across both parent builds', () => {
    const CONFIG = new InjectionToken<string>('config');
    const MULTI = new InjectionToken<string[]>('multi');
    const added = { provide: MULTI, useValue: 'added', multi: true };
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ForwardedChildModule {}
    @NgModule({ imports: [ForwardedChildModule] })
    class ForwardedParentModule {}

    ngMocks.globalKeep(ForwardedChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const first = MockModule(ForwardedParentModule);
      TestBed.overrideModule(ForwardedChildModule, {
        add: { providers: [[forwardRef(() => added)]] },
      });
      const second = MockModule(ForwardedParentModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(MULTI)).toEqual(['added']);
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(ForwardedChildModule);
    }
  });

  it('registers a late multi provider once when importing the parent again', () => {
    const CONFIG = new InjectionToken<string>('config');
    const MULTI = new InjectionToken<string[]>('multi');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class RepeatedChildModule {}
    @NgModule({ imports: [RepeatedChildModule] })
    class RepeatedParentModule {}

    ngMocks.globalKeep(RepeatedChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const parent = MockModule(RepeatedParentModule);
      TestBed.configureTestingModule({ imports: [parent] });
      TestBed.overrideModule(RepeatedChildModule, {
        add: {
          providers: [
            { provide: MULTI, useValue: 'added', multi: true },
          ],
        },
      });

      // The generated child in the first import already received the override.
      TestBed.configureTestingModule({
        imports: [MockModule(RepeatedParentModule)],
      });
      expect(ngMocks.get(MULTI)).toEqual(['added']);
      expect(() => ngMocks.get(CONFIG)).toThrow();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [parent, MockModule(RepeatedParentModule)],
      });
      expect(() => ngMocks.get(MULTI)).toThrow();
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(RepeatedChildModule);
    }
  });

  it('updates a cached root when a child inherits the keep setting from its parent', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({
      providers: [
        { provide: CONFIG, useValue: 'excluded' },
        { provide: FLAG, useValue: 'original' },
      ],
    })
    class InheritedChildModule {}
    @NgModule({ imports: [InheritedChildModule] })
    class KeptParentModule {}
    @NgModule({ imports: [KeptParentModule] })
    class InheritedRootModule {}

    ngMocks.globalKeep(KeptParentModule);
    ngMocks.globalExclude(CONFIG);
    try {
      // The exclusion gives the child a generated class inside the kept parent.
      const cached = MockModule(InheritedRootModule);
      expect(MockModule(InheritedRootModule)).toBe(cached);

      TestBed.overrideModule(InheritedChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(InheritedRootModule)],
      });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(InheritedRootModule)],
      });
      expect(ngMocks.get(FLAG)).toBe('original');
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(KeptParentModule);
    }
  });

  it('excludes a provider added to a kept module before building its parent', () => {
    const CONFIG = new InjectionToken<string>('config');
    @NgModule({})
    class ExcludedProviderModule {}
    @NgModule({ imports: [ExcludedProviderModule] })
    class ExcludedProviderParentModule {}

    ngMocks.globalKeep(ExcludedProviderModule);
    ngMocks.globalExclude(CONFIG);
    try {
      TestBed.overrideModule(ExcludedProviderModule, {
        add: { providers: [{ provide: CONFIG, useValue: 'added' }] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(ExcludedProviderParentModule)],
      });

      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(ExcludedProviderModule);
    }
  });

  it('excludes a provider added to a kept module after caching its parent', () => {
    const CONFIG = new InjectionToken<string>('config');
    @NgModule({})
    class CachedProviderModule {}
    @NgModule({ imports: [CachedProviderModule] })
    class CachedProviderParentModule {}

    ngMocks.globalKeep(CachedProviderModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const cached = MockModule(CachedProviderParentModule);
      expect(MockModule(CachedProviderParentModule)).toBe(cached);
      TestBed.overrideModule(CachedProviderModule, {
        add: { providers: [{ provide: CONFIG, useValue: 'added' }] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(CachedProviderParentModule)],
      });

      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(CachedProviderModule);
    }
  });

  it('applies exclusions when TestBed adds an import to a cached kept module', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({
      providers: [
        { provide: CONFIG, useValue: 'real' },
        { provide: FLAG, useValue: 'added' },
      ],
    })
    class ExcludedImportModule {}
    @NgModule({})
    class ModifiedScopeModule {}
    @NgModule({ imports: [ModifiedScopeModule] })
    class CachedScopeRootModule {}

    ngMocks.globalKeep(ModifiedScopeModule);
    ngMocks.globalKeep(ExcludedImportModule);
    ngMocks.globalExclude(CONFIG);
    try {
      const cached = MockModule(CachedScopeRootModule);
      expect(MockModule(CachedScopeRootModule)).toBe(cached);
      TestBed.overrideModule(ModifiedScopeModule, {
        add: { imports: [ExcludedImportModule] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(CachedScopeRootModule)],
      });
      // The generated subclass retains FLAG and excludes CONFIG.
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(CachedScopeRootModule)],
      });
      expect(() => ngMocks.get(FLAG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(ExcludedImportModule);
      ngMocks.globalWipe(ModifiedScopeModule);
    }
  });

  it('updates a cached parent when TestBed overrides an import it added earlier', () => {
    const CONFIG = new InjectionToken<string>('config');
    const FLAG = new InjectionToken<string>('flag');
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class AddedChildModule {}
    @NgModule({})
    class ModifiedParentModule {}
    @NgModule({ imports: [ModifiedParentModule] })
    class ImportedRootModule {}

    ngMocks.globalKeep(ModifiedParentModule);
    ngMocks.globalKeep(AddedChildModule);
    ngMocks.globalExclude(CONFIG);
    try {
      // Only the override connects the parent to the generated child.
      TestBed.overrideModule(ModifiedParentModule, {
        add: { imports: [AddedChildModule] },
      });
      const cached = MockModule(ImportedRootModule);
      expect(MockModule(ImportedRootModule)).toBe(cached);

      TestBed.overrideModule(AddedChildModule, {
        add: { providers: [{ provide: FLAG, useValue: 'added' }] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(ImportedRootModule)],
      });
      expect(ngMocks.get(FLAG)).toBe('added');
      expect(() => ngMocks.get(CONFIG)).toThrow();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [MockModule(ImportedRootModule)],
      });
      expect(() => ngMocks.get(FLAG)).toThrow();
    } finally {
      ngMocks.globalWipe(CONFIG);
      ngMocks.globalWipe(AddedChildModule);
      ngMocks.globalWipe(ModifiedParentModule);
    }
  });

  it('re-exports the mocked child when TestBed adds an export to a globally kept module', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class ChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [ChildModule] })
    class KeptModule {}
    @NgModule({ imports: [KeptModule] })
    class RootModule {}

    ngMocks.globalKeep(KeptModule);
    ngMocks.globalMock(ChildModule);
    try {
      TestBed.overrideModule(KeptModule, {
        add: { exports: [ChildModule] },
      });
      TestBed.configureTestingModule({
        imports: [MockModule(RootModule)],
      });

      // Angular also registers the providers of a re-exported module.
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(ChildModule);
      ngMocks.globalWipe(KeptModule);
    }
  });

  it('reuses the parent when a queued re-export selects the same mocked child', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    let constructions = 0;
    @NgModule({})
    class QueuedExportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [QueuedExportChildModule] })
    class QueuedExportKeptModule {}
    @NgModule({
      imports: [QueuedExportKeptModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class QueuedExportRootModule {}

    ngMocks.globalKeep(QueuedExportKeptModule);
    ngMocks.globalMock(QueuedExportChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(QueuedExportRootModule);
      TestBed.overrideModule(QueuedExportKeptModule, {
        add: { exports: [QueuedExportChildModule] },
      });
      const second = MockModule(QueuedExportRootModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(MULTI)).toEqual(['parent']);
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(QueuedExportChildModule);
      ngMocks.globalWipe(QueuedExportKeptModule);
    }
  });

  it('reuses the parent when a queued wrapper selects the same mocked child', () => {
    const MULTI = new InjectionToken<string[]>('multi');
    let constructions = 0;
    @NgModule({})
    class WrappedChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [WrappedChildModule] })
    class KeptWrapperModule {}
    @NgModule({
      imports: [KeptWrapperModule],
      providers: [
        { provide: MULTI, useValue: 'parent', multi: true },
      ],
    })
    class WrapperRootModule {}

    ngMocks.globalKeep(KeptWrapperModule);
    ngMocks.globalMock(WrappedChildModule);
    ngMocks.globalKeep(MULTI);
    try {
      const first = MockModule(WrapperRootModule);
      TestBed.overrideModule(KeptWrapperModule, {
        add: {
          imports: [
            {
              ngModule: WrappedChildModule,
              providers: [
                { provide: MULTI, useValue: 'child', multi: true },
              ],
            },
          ],
        },
      });
      const second = MockModule(WrapperRootModule);
      TestBed.configureTestingModule({ imports: [first, second] });
      expect(second).toBe(first);
      expect(ngMocks.get(MULTI)).toEqual(['child', 'parent']);
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(MULTI);
      ngMocks.globalWipe(WrappedChildModule);
      ngMocks.globalWipe(KeptWrapperModule);
    }
  });

  it('re-exports the mocked child when TestBed adds an export after configuration', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class LateExportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [LeafModule, LateExportChildModule] })
    class LateExportKeptModule {}
    @NgModule({ imports: [LateExportKeptModule] })
    class LateExportRootModule {}

    ngMocks.globalKeep(LateExportKeptModule);
    ngMocks.globalMock(LateExportChildModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(LateExportRootModule)],
      }).overrideModule(LateExportKeptModule, {
        add: { exports: [LateExportChildModule] },
      });

      // The export must use the same mock as the generated module's import.
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(LateExportChildModule);
      ngMocks.globalWipe(LateExportKeptModule);
    }
  });

  it('re-exports the mocked child after a direct lookup of the kept module', () => {
    const CONFIG = new InjectionToken<string>('config');
    let constructions = 0;
    @NgModule({ providers: [{ provide: CONFIG, useValue: 'real' }] })
    class DirectExportChildModule {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({ imports: [DirectExportChildModule] })
    class DirectExportKeptModule {}
    @NgModule({ imports: [DirectExportKeptModule] })
    class DirectExportRootModule {}

    ngMocks.globalKeep(DirectExportKeptModule);
    ngMocks.globalMock(DirectExportChildModule);
    try {
      // Only the generated subclass reaches TestBed. Its import already uses the mock.
      MockModule(DirectExportRootModule);
      const direct = MockModule(DirectExportKeptModule);
      expect(direct.prototype instanceof DirectExportKeptModule).toBe(
        true,
      );
      TestBed.configureTestingModule({
        imports: [direct],
      }).overrideModule(DirectExportKeptModule, {
        add: { exports: [DirectExportChildModule] },
      });

      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ imports: [direct] });
      expect(ngMocks.get(CONFIG)).toBe('');
      expect(constructions).toBe(0);
    } finally {
      ngMocks.globalWipe(DirectExportChildModule);
      ngMocks.globalWipe(DirectExportKeptModule);
    }
  });

  it('re-exports a pipe when a sibling resolved its module first', () => {
    ngMocks.globalKeep(LeafModule);
    MockModule(SiblingModule);

    // CachedModule first saw LeafModule after its sibling import had already resolved it.
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('re-exports the pipe from a directly imported generated module', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);

    @NgModule({ imports: [retained], exports: [LeafPipe] })
    class ExplicitProbeModule {}

    TestBed.configureTestingModule({
      imports: [ExplicitProbeModule],
    });
    const original = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(original)).toBe('real:value');
    TestBed.resetTestingModule();

    // The declaration imports the generated class itself, not its source module.
    TestBed.configureTestingModule({
      imports: [MockModule(ExplicitProbeModule)],
    });
    const mocked = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(mocked)).toBe('real:value');
  });

  it('provides the original mock after a directly imported module loses its temporary override', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(ngMocks.formatText(active)).toBe('real:value');
    ngMocks.globalWipe(LeafPipe);

    @NgModule({ imports: [retained], providers: [LeafPipe] })
    class ExplicitProviderModule {}

    const during = MockModule(ExplicitProviderModule);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [during] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
  });

  it('uses the same generated replacement before and after the first cache hit', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);
    ngMocks.globalReplace(LeafModule, retained);

    // Both probes provide the pipe declared by the selected replacement.
    const first = MockModule(ProviderProbeModule);
    const second = MockModule(SecondProviderProbeModule);
    TestBed.configureTestingModule({ imports: [first] });
    expect(ngMocks.findInstance(LeafPipe).transform('value')).toBe(
      'real:value',
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [second] });
    expect(ngMocks.findInstance(LeafPipe).transform('value')).toBe(
      'real:value',
    );
  });

  it('keeps historical pipe choices from a foreign replacement out of both probes', () => {
    ngMocks.globalKeep(LeafPipe);
    const foreign = MockModule(CachedModule);
    ngMocks.globalWipe(LeafPipe);
    ngMocks.globalReplace(LeafModule, foreign);

    const first = MockModule(ProviderProbeModule);
    const second = MockModule(SecondProviderProbeModule);
    TestBed.configureTestingModule({ imports: [first] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [second] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
  });

  it('uses a retained module override only while its mixed TestBed is active', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(getMockedNgDefOf(LeafModule, 'm')).toBe(retained);
    expect(ngMocks.formatText(active)).toBe('real:value');

    // Drop the global rule. The active TestBed still uses its kept pipe.
    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);
    const during = MockModule(ProviderProbeModule);
    expect(MockModule(LeafModule)).toBe(retained);
    TestBed.resetTestingModule();

    // Both parents import the child with its original mocked pipe after reset.
    const after = MockModule(DirectProbeModule);
    TestBed.configureTestingModule({ imports: [during] });
    expect(
      ngMocks.findInstance(LeafPipe).transform('value'),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [after] });
    const restored = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(restored)).toBe('');
  });

  it('re-exports the pipe from a mock supplied through the NG_MOCKS token', () => {
    ngMocks.globalKeep(LeafPipe);
    const retained = MockModule(LeafModule);
    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);

    // The fixture supplies the retained class directly. It still declares the real pipe.
    TestBed.configureTestingModule({
      imports: [retained],
      providers: [
        {
          provide: NG_MOCKS,
          useValue: new Map([[LeafModule, retained]]),
        },
      ],
    });
    MockRender('');
    expect(MockModule(LeafModule)).toBe(retained);
    const probe = MockModule(DirectProbeModule);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [probe] });
    const fixture = MockRender("{{ 'value' | cachedResolution }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  describe('with a different module mock in the active fixture', () => {
    beforeEach(() => {
      const cached = MockModule(LeafModule);
      TestBed.configureTestingModule(
        MockBuilder().mock(LeafModule).keep(LeafPipe).build(),
      );
      MockRender('');
      expect(getMockedNgDefOf(LeafModule, 'm')).not.toBe(cached);
    });

    it('re-exports the real pipe used by the fixture', () => {
      const probe = MockModule(DirectProbeModule);
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({ imports: [probe] });
      const fixture = MockRender("{{ 'value' | cachedResolution }}");
      expect(ngMocks.formatText(fixture)).toBe('real:value');
    });

    it('re-exports the same pipe after another build mocks it', () => {
      const selected = getMockedNgDefOf(LeafModule, 'm');
      // Build another graph for the same source while the fixture stays active.
      MockBuilder().mock(LeafModule).build();
      expect(MockModule(LeafModule)).toBe(selected);
      const probe = MockModule(DirectProbeModule);
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({ imports: [probe] });
      const fixture = MockRender("{{ 'value' | cachedResolution }}");
      expect(ngMocks.formatText(fixture)).toBe('real:value');
    });
  });
});
