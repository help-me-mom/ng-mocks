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
