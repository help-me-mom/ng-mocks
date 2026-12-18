import {
  Directive,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getMockedNgDefOf, MockModule, ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');
const MULTI = new InjectionToken<string[]>('multi');
const API_URL = 'issue-15000-api-url';

@NgModule({
  providers: [
    { provide: CONFIG, useValue: 'base' },
    { provide: MULTI, useValue: 'base', multi: true },
  ],
})
class BaseModule {}

@NgModule({})
class OtherModule {}

@NgModule({ providers: [{ provide: CONFIG, useValue: 'config' }] })
class ConfigModule {}

@NgModule({ providers: [{ provide: API_URL, useValue: '/api' }] })
class UrlModule {}

@NgModule({ providers: [{ provide: API_URL, useValue: '/new' }] })
class ReplacementModule {}

@NgModule({
  providers: [{ provide: MULTI, useValue: 'other', multi: true }],
})
class OtherBaseModule {}

const first = {
  ngModule: BaseModule,
  providers: [
    { provide: CONFIG, useValue: 'first' },
    { provide: MULTI, useValue: 'first', multi: true },
  ],
};
const middle = {
  ngModule: OtherModule,
  providers: [
    { provide: CONFIG, useValue: 'middle' },
    { provide: MULTI, useValue: 'middle', multi: true },
  ],
};
const aliases = {
  ngModule: OtherModule,
  providers: [
    { provide: CONFIG, useValue: 'configured' },
    { provide: MULTI, useExisting: CONFIG, multi: true },
  ],
};

@NgModule({ providers: aliases.providers })
class AliasModule {}

@NgModule({
  providers: [
    {
      provide: MULTI,
      useExisting: forwardRef(() => CONFIG),
      multi: true,
    },
  ],
})
class ExternalAliasModule {}

@NgModule({ imports: [aliases] })
class AliasConsumerModule {}

@NgModule({ imports: [forwardRef(() => first)] })
class ForwardModule {}

@NgModule({ imports: [first] })
class ParentModule {}

@NgModule({ imports: [BaseModule] })
class BareParentModule {}

@NgModule({ imports: [ParentModule] })
class GrandparentModule {}

@NgModule({
  imports: [first],
  providers: [
    { provide: CONFIG, useValue: 'parent' },
    { provide: MULTI, useValue: 'parent', multi: true },
  ],
})
class ConfiguredParentModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:guts', () => {
  it('distinguishes wrappers added to a kept module without original imports', () => {
    const added = new InjectionToken<string>('added');
    const wrapped = {
      ngModule: OtherModule,
      providers: [{ provide: added, useValue: 'configured' }],
    };
    const marked = { ...wrapped, marker: true };
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, { ngModule: OtherModule }, CONFIG),
    )
      .overrideModule(BaseModule, {
        add: { imports: [wrapped, marked] },
      })
      .overrideModule(BaseModule, {
        remove: { imports: [wrapped] },
      });

    expect(ngMocks.get(added)).toBe('configured');
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('preserves order in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [BaseModule, first, middle],
    });
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('preserves order with two wrapped modules', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [first, middle]),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('preserves order with an earlier bare module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [BaseModule, first, middle]),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('keeps the order when a later module imports the wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [BaseModule, ParentModule]),
    );
    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('resolves a nested wrapper before a later import in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [ParentModule, OtherBaseModule],
    });
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'other']);
  });

  it('resolves a nested wrapper before a later kept import in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [MULTI, OtherBaseModule],
        [ParentModule, OtherBaseModule],
      ),
    );
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'other']);
  });

  it('applies nested wrapper providers after modules kept outside the ordered imports', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [CONFIG, MULTI, ConfigModule, OtherBaseModule],
        ParentModule,
      ),
    );

    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'other', 'first']);
  });

  it('resolves a nested wrapper before its parent in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [middle, ConfiguredParentModule],
    });
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'first',
      'parent',
      'middle',
    ]);
  });

  it('applies a direct provider after the nested wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [
        { provide: CONFIG, useValue: 'test' },
        ParentModule,
      ]),
    );
    expect(ngMocks.get(CONFIG)).toBe('test');
  });

  it('resolves a nested wrapper before its parent in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [middle, ConfiguredParentModule]),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'first',
      'parent',
      'middle',
    ]);
  });

  it('keeps the parent override next to an empty wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [CONFIG, MULTI],
        [{ ngModule: OtherModule }, ConfiguredParentModule],
      ),
    );
    expect(ngMocks.get(CONFIG)).toBe('parent');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'parent']);
  });

  it('excludes providers from the bare module and its nested wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, [BaseModule, ParentModule], [CONFIG, MULTI]),
    );
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('excludes a token from both the wrapper and its module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        MULTI,
        first,
        forwardRef(() => CONFIG),
      ),
    );
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('retains the wrapper choices when a real import triggers a TestBed rebuild', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([OtherModule, MULTI], first, CONFIG),
    );

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('mocks wrapper values only once when TestBed also imports a real module', () => {
    TestBed.configureTestingModule(ngMocks.guts(OtherModule, first));
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('omits a wrapper already excluded in a retained import', () => {
    @NgModule({ imports: [BaseModule] })
    class BareParent {}
    ngMocks.globalExclude(BaseModule);
    try {
      const retained = MockModule(BareParent);
      ngMocks.globalWipe(BaseModule);
      TestBed.configureTestingModule(
        ngMocks.guts(MULTI, [{ ngModule: retained }, first]),
      );
      expect(() => ngMocks.get(MULTI)).toThrow();
    } finally {
      ngMocks.globalWipe(BaseModule);
    }
  });

  it('leaves providers unread when a retained import excludes the wrapper module', () => {
    let reads = 0;
    const wrapper = {
      ngModule: BaseModule,
      get providers() {
        reads += 1;
        return first.providers;
      },
    };
    @NgModule({ imports: [BaseModule] })
    class ExcludingParent {}

    ngMocks.globalExclude(BaseModule);
    try {
      const retained = MockModule(ExcludingParent);
      ngMocks.globalWipe(BaseModule);
      // The first import supplies the exclusion even after the global choice expires.
      const metadata = ngMocks.guts(MULTI, [
        { ngModule: retained },
        wrapper,
      ]);
      expect(reads).toBe(0);
      TestBed.configureTestingModule(metadata);
      expect(() => ngMocks.get(MULTI)).toThrow();
    } finally {
      ngMocks.globalWipe(BaseModule);
    }
  });

  it('drops the choices of a wrapper superseded in the original array', () => {
    const metadata = ngMocks.guts(MULTI, first, CONFIG);
    metadata.imports!.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('drops the choices of a nested bare import superseded by the real module', () => {
    const metadata = ngMocks.guts(MULTI, BareParentModule, CONFIG);
    metadata.imports!.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('drops the providers of a nested wrapper superseded by the real module', () => {
    const metadata = ngMocks.guts(MULTI, ParentModule, CONFIG);
    metadata.imports!.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('drops the temporary provider module when replacing the only mock in place', () => {
    const metadata = ngMocks.guts(MULTI, ParentModule, CONFIG);
    metadata.imports![0] = BaseModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('keeps only the providers of the remaining real wrapper', () => {
    const kept = ngMocks.guts(
      [BaseModule, CONFIG, MULTI],
      ParentModule,
    );
    const removed = ngMocks.guts(MULTI, ParentModule, CONFIG);
    removed.imports!.splice(0, 1);
    TestBed.configureTestingModule({
      imports: [...kept.imports!, ...removed.imports!],
    });

    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('leaves the first nested wrapper inactive when a later wrapper mocks the module again', () => {
    const previous = ngMocks.guts(MULTI, ParentModule, CONFIG);
    const current = ngMocks.guts([MULTI, CONFIG], {
      ngModule: BaseModule,
      providers: [
        { provide: MULTI, useValue: 'current', multi: true },
      ],
    });
    TestBed.configureTestingModule({
      imports: [
        ...previous.imports!,
        BaseModule,
        ...current.imports!,
      ],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'current']);
  });

  it('keeps parent and TestBed providers when a nested wrapper is superseded in a copy', () => {
    const metadata = ngMocks.guts(
      [CONFIG, MULTI],
      ConfiguredParentModule,
    );
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, BaseModule],
      providers: [
        ...metadata.providers!,
        { provide: MULTI, useValue: 'last', multi: true },
      ],
    });

    // The parent still contributes its own providers before the later real import.
    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['parent', 'base', 'last']);
  });

  it('drops only the superseded wrapper choices when a sibling remains', () => {
    const metadata = ngMocks.guts(
      MULTI,
      [first, { ngModule: UrlModule }],
      [CONFIG, API_URL],
    );
    // The real module restores CONFIG. The other wrapper still excludes API_URL.
    TestBed.configureTestingModule({
      imports: [...metadata.imports!, BaseModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('keeps an exclusion on a real sibling when copying a wrapper and its imports', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], first, [
      CONFIG,
      API_URL,
    ]);
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, OtherModule],
    });

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('applies each request once when its wrappers surround another request', () => {
    const excluded = ngMocks.guts(
      UrlModule,
      [{ ngModule: BaseModule }, { ngModule: ConfigModule }],
      API_URL,
    );
    const kept = ngMocks.guts(API_URL, { ngModule: OtherBaseModule });
    const [wrapper, ...siblings] = excluded.imports!;

    TestBed.configureTestingModule({
      imports: [wrapper, ...kept.imports!, ...siblings],
    });

    expect(ngMocks.get<string>(API_URL)).toBe('/api');
  });

  it('keeps an explicit request-wide choice when an unrelated real sibling remains', () => {
    const excluded = ngMocks.guts(
      UrlModule,
      [{ ngModule: BaseModule }, { ngModule: ConfigModule }],
      API_URL,
    );
    const kept = ngMocks.guts([API_URL, OtherModule], {
      ngModule: OtherBaseModule,
    });
    const [wrapper, ...siblings] = excluded.imports!;

    TestBed.configureTestingModule({
      imports: [wrapper, ...kept.imports!, ...siblings],
    });

    expect(ngMocks.get<string>(API_URL)).toBe('/api');
  });

  it('leaves the provider list of an excluded nested wrapper unread', () => {
    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        reads += 1;
        return [{ provide: API_URL, useValue: '/skipped' }];
      },
    };
    @NgModule({ imports: [wrapper] })
    class ExcludedWrapperParent {}

    const metadata = ngMocks.guts(
      ExcludedWrapperParent,
      { ngModule: BaseModule },
      OtherModule,
    );
    metadata.imports!.push(BaseModule);
    TestBed.configureTestingModule(metadata);
    expect(reads).toBe(0);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('uses the first active wrapper to order requests on the original imports array', () => {
    const excluded = ngMocks.guts(
      UrlModule,
      [{ ngModule: BaseModule }, { ngModule: ConfigModule }],
      API_URL,
    );
    const kept = ngMocks.guts(API_URL, { ngModule: OtherBaseModule });
    excluded.imports!.unshift(...kept.imports!);

    TestBed.configureTestingModule(excluded);

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('ignores a superseded wrapper and its temporary provider module when ordering requests', () => {
    const excluded = ngMocks.guts(
      [MULTI, UrlModule],
      [ParentModule, { ngModule: ConfigModule }],
      [CONFIG, API_URL],
    );
    const kept = ngMocks.guts(API_URL, { ngModule: OtherBaseModule });
    const [wrapper, providers, ...siblings] = excluded.imports!;

    // BaseModule replaces the nested wrapper. ConfigModule now follows the keep request.
    TestBed.configureTestingModule({
      imports: [
        wrapper,
        providers,
        ...kept.imports!,
        ...siblings,
        BaseModule,
      ],
    });

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('groups a filtered provider with the first active wrapper of its request', () => {
    const excluded = ngMocks.guts(
      UrlModule,
      [
        { ngModule: BaseModule },
        {
          ngModule: ConfigModule,
          providers: [{ provide: API_URL, useValue: 'unused' }],
        },
      ],
      API_URL,
    );
    const kept = ngMocks.guts(API_URL, { ngModule: OtherBaseModule });
    const [wrapper, ...siblings] = excluded.imports!;

    TestBed.configureTestingModule({
      imports: [wrapper, ...kept.imports!, ...siblings],
    });

    expect(ngMocks.get<string>(API_URL)).toBe('/api');
  });

  it('keeps a sibling exclusion when copying a temporary provider module', () => {
    const metadata = ngMocks.guts(
      [MULTI, UrlModule],
      [OtherBaseModule, BareParentModule],
      [CONFIG, API_URL],
    );
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['other', 'base']);
  });

  it('preserves a separate exclusion on a kept sibling of a superseded wrapper', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], first, [
      CONFIG,
      API_URL,
    ]);
    metadata.imports!.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('keeps a sibling exclusion when a real import replaces a copied nested wrapper', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], ParentModule, [
      CONFIG,
      API_URL,
    ]);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!, BaseModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('discards sibling choices when both the nested wrapper and its sibling are replaced', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], ParentModule, [
      CONFIG,
      API_URL,
    ]);
    const imports = [...metadata.imports!];
    imports.splice(imports.indexOf(UrlModule), 1);
    TestBed.configureTestingModule({
      imports: [...imports, BaseModule, ReplacementModule],
    });

    expect(ngMocks.get<string>(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('discards the removed sibling exclusion after editing the original imports', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], ParentModule, [
      CONFIG,
      API_URL,
    ]);
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(UrlModule), 1);
    imports.push(BaseModule, ReplacementModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get<string>(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('discards the removed sibling exclusion while keeping the nested wrapper active', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], ParentModule, [
      CONFIG,
      API_URL,
    ]);
    const imports = metadata.imports!;
    imports[imports.indexOf(UrlModule)] = ReplacementModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get<string>(API_URL)).toBe('/new');
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('keeps a sibling exclusion when a nested bare mock has no provider choices', () => {
    const metadata = ngMocks.guts(
      UrlModule,
      BareParentModule,
      API_URL,
    );
    TestBed.configureTestingModule(metadata);

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps a sibling exclusion after replacing the last mock in a copy of the imports', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], ParentModule, [
      CONFIG,
      API_URL,
    ]);
    const imports = [...metadata.imports!];
    imports[0] = BaseModule;
    TestBed.configureTestingModule({ imports });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('preserves a kept sibling exclusion after replacing the last mock in place', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], ParentModule, [
      CONFIG,
      API_URL,
    ]);
    metadata.imports![0] = BaseModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('preserves a kept sibling exclusion when a real import replaces a direct wrapper', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], first, [
      CONFIG,
      API_URL,
    ]);
    metadata.imports![0] = BaseModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('mocks a token from a kept module without adding a mock declaration', () => {
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('keeps the module injectable when mocking one of its providers', () => {
    let constructions = 0;
    @NgModule({
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    })
    class InjectableModule {
      public constructor() {
        constructions += 1;
      }
    }

    TestBed.configureTestingModule(
      ngMocks.guts(InjectableModule, CONFIG),
    );

    // The original token must resolve to the module Angular already constructed.
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(
      ngMocks.get(InjectableModule) instanceof InjectableModule,
    ).toBe(true);
    expect(constructions).toBe(1);
  });

  it('preserves an earlier TestBed addition to the kept module', () => {
    TestBed.overrideModule(BaseModule, {
      add: {
        providers: [
          { provide: MULTI, useValue: 'added', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'added']);
  });

  it('replays a replaced provider list once after changing an imported wrapper', () => {
    TestBed.overrideModule(ConfiguredParentModule, {
      set: {
        providers: [
          { provide: MULTI, useValue: 'replaced', multi: true },
        ],
      },
    });
    TestBed.overrideModule(ConfiguredParentModule, {
      add: {
        providers: [
          { provide: MULTI, useValue: 'added', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ConfiguredParentModule, CONFIG),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'first',
      'replaced',
      'added',
    ]);
  });

  it('keeps an earlier import without replaying its multi providers twice', () => {
    TestBed.overrideModule(BaseModule, {
      add: {
        imports: [
          {
            ngModule: OtherModule,
            providers: [
              { provide: MULTI, useValue: 'added', multi: true },
            ],
          },
        ],
      },
    });
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['added', 'base']);
  });

  it('removes a TestBed import after mocking a provider in its wrapper', () => {
    TestBed.overrideModule(BaseModule, {
      add: { imports: [middle] },
    });

    // TestBed must still match the original wrapper after ngMocks changes its CONFIG provider.
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, {
      remove: { imports: [middle] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('removes the original wrapper after TestBed replaces the imports', () => {
    TestBed.configureTestingModule(ngMocks.guts(ParentModule, CONFIG))
      .overrideModule(ParentModule, {
        set: { imports: [first] },
      })
      .overrideModule(ParentModule, {
        remove: { imports: [first] },
      });

    // The set operation restored the original wrapper with its real CONFIG recipe.
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(() => ngMocks.get(MULTI)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('keeps later TestBed additions when removing an earlier wrapper', () => {
    TestBed.configureTestingModule(ngMocks.guts(ParentModule, CONFIG))
      .overrideModule(ParentModule, {
        add: { imports: [middle] },
      })
      .overrideModule(ParentModule, {
        remove: { imports: [first] },
      });

    expect(ngMocks.get(MULTI)).toEqual(['middle']);
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(() => ngMocks.get(BaseModule)).toThrow();
  });

  it('removes only the requested wrapper when an exclusion makes two imports equal', () => {
    const retained = {
      ngModule: OtherModule,
      providers: [middle.providers[1]],
    };
    @NgModule({ imports: [middle, retained] })
    class EqualImportsModule {}

    // Both wrappers now provide only MULTI. TestBed must still distinguish the original imports.
    TestBed.configureTestingModule(
      ngMocks.guts(EqualImportsModule, null, CONFIG),
    ).overrideModule(EqualImportsModule, {
      remove: { imports: [middle] },
    });

    expect(ngMocks.get(MULTI)).toEqual(['middle']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
  });

  it('leaves an unused forward reference unresolved when removing an import', () => {
    let reads = 0;
    // Angular stringifies anonymous references when it names the entry.
    const unusedModule = () => {
      reads += 1;
      return OtherModule;
    };
    const unused = forwardRef(unusedModule);
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, { remove: { imports: [unused] } });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(reads).toBe(0);
  });

  it('retains the live addition when TestBed imports an unrelated mock', () => {
    const imports = [UrlModule, OtherModule];
    TestBed.configureTestingModule({
      imports: [BaseModule],
    }).overrideModule(BaseModule, { add: { imports } });
    TestBed.configureTestingModule({
      imports: [MockModule(ConfigModule)],
    });

    imports[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
  });

  it('keeps new additions when TestBed remaps a sibling in the same array', () => {
    let constructions = 0;
    @NgModule({})
    class SiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    const imports = [UrlModule, OtherModule, SiblingModule];
    TestBed.configureTestingModule({
      imports: [BaseModule],
    }).overrideModule(BaseModule, { add: { imports } });
    TestBed.configureTestingModule({
      imports: [MockModule(SiblingModule)],
    });

    imports[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(constructions).toBe(0);
  });

  it('remaps a mock added to the array after a TestBed override', () => {
    let constructions = 0;
    @NgModule({})
    class ReplacementChildModule {
      public constructor() {
        constructions += 1;
      }
    }

    const imports = [UrlModule, OtherModule];
    TestBed.configureTestingModule({
      imports: [BaseModule],
    }).overrideModule(BaseModule, { set: { imports } });
    TestBed.configureTestingModule({
      imports: [MockModule(ReplacementChildModule)],
    });
    imports[0] = ReplacementChildModule;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(() => ngMocks.get(API_URL)).toThrow();
    expect(constructions).toBe(0);
  });

  it('uses the current nested imports after remapping a sibling inside the group', () => {
    let constructions = 0;
    @NgModule({})
    class NestedSiblingModule {
      public constructor() {
        constructions += 1;
      }
    }
    const group = [UrlModule, NestedSiblingModule];
    TestBed.configureTestingModule({
      imports: [BaseModule],
    }).overrideModule(BaseModule, {
      add: { imports: [group, OtherModule] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(NestedSiblingModule)],
    });

    group[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(constructions).toBe(0);
  });

  it('uses imports appended to an initially empty addition', () => {
    const imports: Array<typeof UrlModule> = [];
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, { add: { imports } });

    imports.push(ReplacementModule, OtherModule);
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
  });

  it('uses the current imports after TestBed adds them', () => {
    const imports = [UrlModule, OtherModule];
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, { add: { imports } });

    imports[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
  });

  it('uses the current imports after TestBed replaces them', () => {
    const imports = [UrlModule, OtherModule];
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, { set: { imports } });

    imports[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [OtherModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
  });

  it('uses the live removal recipe again when removing a second provider', () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const a = { provide: first, useValue: 'first' };
    const b = { provide: second, useValue: 'second' };
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG))
      .overrideModule(BaseModule, { set: { providers: [a, b] } })
      .overrideModule(BaseModule, { remove: { providers: [a] } });

    a.useValue = 'updated';
    TestBed.overrideModule(BaseModule, {
      remove: { providers: [b] },
    });
    expect(() => ngMocks.get(first)).toThrow();
    expect(() => ngMocks.get(second)).toThrow();
  });

  it('keeps edits after a removal when TestBed adds another provider', () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const a = { provide: first, useValue: 'first' };
    const providers = [{ provide: CONFIG, useValue: 'old' }, a];
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG))
      .overrideModule(BaseModule, { set: { providers } })
      .overrideModule(BaseModule, { remove: { providers: [a] } });

    providers[0] = { provide: CONFIG, useValue: 'new' };
    TestBed.overrideModule(BaseModule, {
      add: { providers: [{ provide: second, useValue: 'second' }] },
    });
    expect(ngMocks.get(CONFIG)).toBe('new');
    expect(() => ngMocks.get(first)).toThrow();
    expect(ngMocks.get(second)).toBe('second');
  });

  it('replays the latest provider list across two removals', () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const a = { provide: first, useValue: 'first' };
    const b = { provide: second, useValue: 'second' };
    const providers = [{ provide: CONFIG, useValue: 'old' }, a, b];
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG))
      .overrideModule(BaseModule, { set: { providers } })
      .overrideModule(BaseModule, { remove: { providers: [a] } });

    providers[0] = { provide: CONFIG, useValue: 'new' };
    TestBed.overrideModule(BaseModule, {
      remove: { providers: [b] },
    });

    expect(ngMocks.get(CONFIG)).toBe('new');
    expect(() => ngMocks.get(first)).toThrow();
    expect(() => ngMocks.get(second)).toThrow();
  });

  it('uses the current provider list after TestBed replaces it', () => {
    const added = new InjectionToken<string>('temporary');
    const temporary = { provide: added, useValue: 'temporary' };
    const providers = [
      { provide: CONFIG, useValue: 'old' },
      temporary,
    ];
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, { set: { providers } });

    // TestBed reuses the supplied array when it processes the next removal.
    providers[0] = { provide: CONFIG, useValue: 'new' };
    TestBed.overrideModule(BaseModule, {
      remove: { providers: [temporary] },
    });

    expect(ngMocks.get(CONFIG)).toBe('new');
    expect(() => ngMocks.get(added)).toThrow();
  });

  it('keeps a wrapper when only its rewritten providers match a removal', () => {
    @NgModule({ imports: [middle, UrlModule] })
    class MixedParentModule {}

    // Mocking the second child changes the parent class. The first wrapper loses CONFIG.
    TestBed.configureTestingModule(
      ngMocks.guts(
        MixedParentModule,
        { ngModule: UrlModule },
        CONFIG,
      ),
    ).overrideModule(MixedParentModule, {
      remove: {
        imports: [
          { ngModule: OtherModule, providers: [middle.providers[1]] },
        ],
      },
    });

    expect(ngMocks.get(MULTI)).toEqual(['middle']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('removes a rewritten wrapper group and an unchanged import together', () => {
    const group = [middle];
    @NgModule({
      imports: [group, UrlModule],
      providers: [{ provide: CONFIG, useValue: 'base' }],
    })
    class RewrittenImportsModule {}
    TestBed.configureTestingModule(
      ngMocks.guts(RewrittenImportsModule, CONFIG),
    ).overrideModule(RewrittenImportsModule, {
      remove: { imports: [group, UrlModule] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('removes a copied wrapper and import group after mocking their providers', () => {
    const group = [middle];
    @NgModule({
      imports: [first, group, OtherBaseModule],
      providers: [{ provide: CONFIG, useValue: 'real' }],
    })
    class CopiedImportsModule {}

    // TestBed compares the whole entry, including the original CONFIG recipe.
    TestBed.configureTestingModule({
      imports: [CopiedImportsModule],
    }).overrideModule(CopiedImportsModule, {
      remove: { imports: [{ ...first }, [...group]] },
    });
    const expected = ngMocks.get(MULTI);
    expect(expected).toEqual(['other']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(CopiedImportsModule, CONFIG),
    ).overrideModule(CopiedImportsModule, {
      remove: { imports: [{ ...first }, [...group]] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('matches an omitted provider list with a wrapper getter returning undefined', () => {
    let providers: typeof first.providers | undefined;
    const removed = {
      ngModule: OtherModule,
      get providers() {
        return providers;
      },
      set providers(value: typeof providers) {
        providers = value;
      },
    };
    @NgModule({ imports: [first, removed] })
    class OptionalProvidersModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(OptionalProvidersModule, CONFIG),
    ).overrideModule(OptionalProvidersModule, {
      remove: { imports: [{ ngModule: OtherModule }] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('removes a copy of a wrapper with a provider getter after mocking a sibling', () => {
    let providers = [middle.providers[1]];
    const removed = {
      ngModule: OtherModule,
      get providers() {
        return providers;
      },
      // TestBed can write the resolved provider list back to the wrapper.
      set providers(value: typeof providers) {
        providers = value;
      },
    };
    @NgModule({ imports: [first, removed] })
    class GetterImportsModule {}

    // The copy contains the list returned by the getter.
    TestBed.configureTestingModule({
      imports: [GetterImportsModule],
    }).overrideModule(GetterImportsModule, {
      remove: { imports: [{ ...removed }] },
    });
    const expected = ngMocks.get(MULTI);
    expect(expected).toEqual(['base', 'first']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(GetterImportsModule, CONFIG),
    ).overrideModule(GetterImportsModule, {
      remove: { imports: [{ ...removed }] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('keeps an earlier removal of a nested provider list', () => {
    const group = [
      { provide: MULTI, useValue: 'removed', multi: true },
    ];
    @NgModule({
      providers: [group, { provide: CONFIG, useValue: 'base' }],
    })
    class GroupedModule {}

    TestBed.overrideModule(GroupedModule, {
      remove: { providers: [group] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(GroupedModule, CONFIG),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('applies a module removal before remapping an imported wrapper', () => {
    TestBed.overrideModule(ConfiguredParentModule, {
      remove: { imports: [first] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ConfiguredParentModule, CONFIG),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['parent']);
  });

  it('remaps the surviving wrapper after removing a sibling', () => {
    @NgModule({ imports: [first, middle] })
    class SiblingImportsModule {}
    TestBed.overrideModule(SiblingImportsModule, {
      remove: { imports: [first] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(SiblingImportsModule, CONFIG),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['middle']);
    expect(() => ngMocks.get(BaseModule)).toThrow();
  });

  it('keeps a replacement import when TestBed removed the only wrapper', () => {
    TestBed.overrideModule(ConfiguredParentModule, {
      remove: { imports: [first] },
      add: { imports: [middle] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ConfiguredParentModule, CONFIG),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['middle', 'parent']);
  });

  it('honors provider changes between repeated TestBed configurations', () => {
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));
    TestBed.overrideModule(BaseModule, {
      remove: {
        providers: [
          { provide: MULTI, useValue: 'base', multi: true },
        ],
      },
      add: {
        providers: [
          { provide: MULTI, useValue: 'added', multi: true },
        ],
      },
    });
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['added']);
  });

  it('removes the only mocked provider between TestBed configurations', () => {
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));
    // The caller removes the original recipe after the first configuration mocked it.
    TestBed.overrideModule(BaseModule, {
      remove: { providers: [{ provide: CONFIG, useValue: 'base' }] },
    });
    TestBed.configureTestingModule(ngMocks.guts(BaseModule, CONFIG));

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('removes the only mocked wrapper between TestBed configurations', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(ParentModule, CONFIG),
    );
    TestBed.overrideModule(ParentModule, {
      remove: { imports: [first] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ParentModule, CONFIG),
    );

    // Removing the wrapper also removes the module that supplied the base providers.
    expect(ngMocks.get(ParentModule) instanceof ParentModule).toBe(
      true,
    );
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('keeps the remaining wrapper when removing a mocked sibling between configurations', () => {
    @NgModule({ imports: [first, middle] })
    class TwoWrappersModule {}
    TestBed.configureTestingModule(
      ngMocks.guts(TwoWrappersModule, CONFIG),
    );
    TestBed.overrideModule(TwoWrappersModule, {
      remove: { imports: [first] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(TwoWrappersModule, CONFIG),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['middle']);
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
  });

  it('keeps a shared multi provider from a direct real wrapper', () => {
    TestBed.configureTestingModule({
      imports: [middle, MockModule(OtherBaseModule)],
    });

    // TestBed registers wrapper providers after the imported modules.
    expect(ngMocks.get(MULTI)).toEqual(['other', 'middle']);
  });

  it('removes an import group after mocking a sibling wrapper provider', () => {
    const group = [OtherBaseModule];
    @NgModule({ imports: [first, group] })
    class GroupedImportsModule {}

    // Changing the wrapper must leave the other import group available for removal.
    TestBed.configureTestingModule(
      ngMocks.guts(GroupedImportsModule, CONFIG),
    ).overrideModule(GroupedImportsModule, {
      remove: { imports: [group] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
    expect(() => ngMocks.get(OtherBaseModule)).toThrow();
  });

  it('excludes a module when TestBed sets the parent exports', () => {
    TestBed.overrideModule(BareParentModule, {
      set: { exports: [BaseModule, UrlModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(BareParentModule, null, BaseModule),
    );

    // Replaying the original export list would register the excluded module again.
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get<string>(API_URL)).toBe('/api');
  });

  it('excludes a module when TestBed adds it to the parent exports', () => {
    TestBed.overrideModule(BareParentModule, {
      add: { exports: [BaseModule, UrlModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(BareParentModule, null, BaseModule),
    );

    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get<string>(API_URL)).toBe('/api');
  });

  it('removes an export group after adding a re-export and mocking a provider', () => {
    const group = [OtherBaseModule];
    @NgModule({
      exports: [group],
      providers: [{ provide: CONFIG, useValue: 'real' }],
    })
    class AddedExportsModule {}

    TestBed.overrideModule(AddedExportsModule, {
      add: { exports: [UrlModule] },
    });
    TestBed.configureTestingModule({
      imports: [AddedExportsModule],
    }).overrideModule(AddedExportsModule, {
      remove: { exports: [group] },
    });
    const expected = ngMocks.get<string>(API_URL);
    expect(expected).toBe('/api');
    expect(() => ngMocks.get(MULTI)).toThrow();
    TestBed.resetTestingModule();

    // TestBed must still match the original group after ngMocks merges the added export.
    TestBed.overrideModule(AddedExportsModule, {
      add: { exports: [UrlModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(AddedExportsModule, CONFIG),
    ).overrideModule(AddedExportsModule, {
      remove: { exports: [group] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get<string>(API_URL)).toBe(expected);
    expect(() => ngMocks.get(MULTI)).toThrow();
    expect(() => ngMocks.get(OtherBaseModule)).toThrow();
  });

  it('removes an export group after excluding another exported module', () => {
    const group = [OtherBaseModule];
    @NgModule({ exports: [group, BaseModule, UrlModule] })
    class GroupedExportsModule {}

    TestBed.configureTestingModule({
      imports: [GroupedExportsModule],
    }).overrideModule(GroupedExportsModule, {
      remove: { exports: [group, BaseModule] },
    });
    const expected = ngMocks.get<string>(API_URL);
    expect(expected).toBe('/api');
    expect(() => ngMocks.get(MULTI)).toThrow();
    TestBed.resetTestingModule();

    // Excluding BaseModule rewrites the exports. TestBed must still match the whole group.
    TestBed.configureTestingModule(
      ngMocks.guts(GroupedExportsModule, null, BaseModule),
    ).overrideModule(GroupedExportsModule, {
      remove: { exports: [group] },
    });

    expect(ngMocks.get<string>(API_URL)).toBe(expected);
    expect(() => ngMocks.get(BaseModule)).toThrow();
    expect(() => ngMocks.get(OtherBaseModule)).toThrow();
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('removes a forwarded import group after mocking a sibling wrapper provider', () => {
    const group = [forwardRef(() => OtherBaseModule)];
    @NgModule({ imports: [first, group] })
    class ForwardedImportsModule {}

    // TestBed compares the original forward reference when it removes the group.
    TestBed.configureTestingModule({
      imports: [ForwardedImportsModule],
    }).overrideModule(ForwardedImportsModule, {
      remove: { imports: [group] },
    });
    const expected = ngMocks.get(MULTI);
    expect(expected).toEqual(['base', 'first']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(ForwardedImportsModule, CONFIG),
    ).overrideModule(ForwardedImportsModule, {
      remove: { imports: [group] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(OtherBaseModule)).toThrow();
  });

  it('applies a later TestBed override to the kept module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, CONFIG),
    ).overrideModule(BaseModule, {
      add: {
        providers: [
          { provide: MULTI, useValue: 'added', multi: true },
        ],
      },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'added']);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [BaseModule] });
    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('preserves a wrapper provider for the kept module token', () => {
    const supplied = new BaseModule();
    const wrapper = {
      ngModule: BaseModule,
      providers: [{ provide: BaseModule, useValue: supplied }],
    };
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, wrapper, CONFIG),
    );

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(BaseModule)).toBe(supplied);
  });

  it('mocks a string token from a kept module', () => {
    TestBed.configureTestingModule(ngMocks.guts(UrlModule, API_URL));

    expect(ngMocks.get<string>(API_URL)).toBe('');
  });

  it('applies a provider exclusion to a kept module without adding a mock', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(BaseModule, null, CONFIG),
    );

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('applies a provider exclusion to an unchanged kept wrapper', () => {
    const metadata = ngMocks.guts([MULTI, BaseModule], first, CONFIG);
    TestBed.configureTestingModule(metadata);

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('keeps a wrapped sibling exclusion when a real import replaces the last mock', () => {
    const metadata = ngMocks.guts(
      [MULTI, UrlModule],
      [first, { ngModule: UrlModule }],
      [CONFIG, API_URL],
    );
    metadata.imports![0] = BaseModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('keeps a wrapped sibling exclusion when only the imports are copied', () => {
    const metadata = ngMocks.guts(
      [MULTI, UrlModule],
      [first, { ngModule: UrlModule }],
      [CONFIG, API_URL],
    );
    TestBed.configureTestingModule({
      imports: [...metadata.imports!, BaseModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('drops the sibling exclusion when a kept wrapper changes its module', () => {
    const sibling = { ngModule: UrlModule };
    const metadata = ngMocks.guts(
      [MULTI, UrlModule],
      [first, sibling],
      [CONFIG, API_URL],
    );
    sibling.ngModule = ReplacementModule;
    metadata.imports![0] = BaseModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get<string>(API_URL)).toBe('/new');
  });

  it('drops the sibling exclusion when the wrapper changes beside an active mock', () => {
    const sibling = { ngModule: UrlModule };
    const metadata = ngMocks.guts(
      [MULTI, UrlModule],
      [first, sibling],
      [CONFIG, API_URL],
    );
    sibling.ngModule = ReplacementModule;
    TestBed.configureTestingModule(metadata);

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get<string>(API_URL)).toBe('/new');
  });

  it('keeps the wrapped sibling providers and exclusion after removing another sibling', () => {
    const wrapper = {
      ngModule: UrlModule,
      providers: [
        { provide: MULTI, useValue: 'wrapped', multi: true },
      ],
    };
    const metadata = ngMocks.guts(
      [MULTI, UrlModule, ConfigModule],
      [first, wrapper],
      [CONFIG, API_URL],
    );
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(ConfigModule), 1);
    imports[0] = BaseModule;
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'wrapped']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('keeps an exclusion for a provider on a retained re-export', () => {
    @NgModule({ exports: [UrlModule] })
    class ReexportModule {}

    const metadata = ngMocks.guts(
      [MULTI, ReexportModule, ConfigModule],
      ParentModule,
      [CONFIG, API_URL],
    );
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(ConfigModule), 1);
    imports.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('keeps an exclusion for a provider on a retained nested wrapper', () => {
    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        reads += 1;
        return [{ provide: API_URL, useValue: '/wrapper' }];
      },
    };
    @NgModule({
      imports: [{ ngModule: OtherBaseModule }, wrapper],
    })
    class WrappedModule {}

    const metadata = ngMocks.guts(
      [MULTI, WrappedModule, ConfigModule],
      ParentModule,
      [CONFIG, API_URL],
    );
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(ConfigModule), 1);
    imports.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(reads).toBe(1);
    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('preserves the exclusion of a module token in a retained provider list', () => {
    @NgModule({})
    class DirectTokenModule {}
    @NgModule({
      providers: [
        {
          provide: DirectTokenModule,
          useValue: new DirectTokenModule(),
        },
      ],
    })
    class DirectOwnerModule {}

    const metadata = ngMocks.guts(
      [DirectOwnerModule, ConfigModule],
      undefined,
      DirectTokenModule,
    );
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(ConfigModule), 1);
    TestBed.configureTestingModule(metadata);

    expect(
      ngMocks.get(DirectOwnerModule) instanceof DirectOwnerModule,
    ).toBe(true);
    expect(() => ngMocks.get(DirectTokenModule)).toThrow();
  });

  it('preserves the exclusion of a module token on a retained nested wrapper', () => {
    @NgModule({})
    class TokenModule {}
    @NgModule({
      imports: [
        {
          ngModule: OtherModule,
          providers: [
            { provide: TokenModule, useValue: new TokenModule() },
          ],
        },
      ],
    })
    class WrappedTokenModule {}

    // The wrapper uses TokenModule only as a provider token.
    const metadata = ngMocks.guts(
      [WrappedTokenModule, ConfigModule],
      undefined,
      TokenModule,
    );
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(ConfigModule), 1);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(OtherModule) instanceof OtherModule).toBe(
      true,
    );
    expect(() => ngMocks.get(TokenModule)).toThrow();
  });

  it('keeps an unchanged real wrapper and sibling in their original order', () => {
    const metadata = ngMocks.guts(
      [BaseModule, CONFIG, MULTI, OtherBaseModule],
      ParentModule,
    );
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'other', 'first']);
  });

  it('discards the removed sibling exclusion when a different kept module remains', () => {
    const metadata = ngMocks.guts(
      [MULTI, UrlModule, OtherModule],
      ParentModule,
      [CONFIG, API_URL],
    );
    const imports = metadata.imports!;
    imports.splice(imports.indexOf(UrlModule), 1);
    imports.push(BaseModule, ReplacementModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get<string>(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('keeps only the active sibling exclusions after copying nested imports', () => {
    const metadata = ngMocks.guts(
      [MULTI, UrlModule, ConfigModule],
      ParentModule,
      [CONFIG, API_URL],
    );
    const imports = [...metadata.imports!];
    imports.splice(imports.indexOf(UrlModule), 1);
    TestBed.configureTestingModule({
      imports: [...imports, BaseModule, ReplacementModule],
    });

    expect(ngMocks.get<string>(API_URL)).toBe('/new');
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('keeps an exclusion shared by a surviving module and a superseded wrapper', () => {
    const metadata = ngMocks.guts(
      [UrlModule, ConfigModule],
      {
        ngModule: OtherModule,
        providers: [{ provide: CONFIG, useValue: 'wrapper' }],
      },
      [CONFIG, API_URL],
    );
    metadata.imports!.push(OtherModule);
    TestBed.configureTestingModule(metadata);

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('keeps a sibling exclusion when adding a real module to copied wrapper imports', () => {
    const metadata = ngMocks.guts([MULTI, UrlModule], first, [
      CONFIG,
      API_URL,
    ]);
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, BaseModule],
      declarations: [...metadata.declarations!],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    expect(() => ngMocks.get<string>(API_URL)).toThrow();
  });

  it('leaves a nested wrapper active when a real import supersedes a sibling', () => {
    const metadata = ngMocks.guts(
      MULTI,
      [{ ngModule: UrlModule }, ParentModule],
      [CONFIG, API_URL],
    );
    metadata.imports!.push(UrlModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get<string>(API_URL)).toBe('/api');
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('drops choices that apply only to providers on a superseded wrapper', () => {
    const wrapper = {
      ngModule: UrlModule,
      providers: first.providers,
    };
    const metadata = ngMocks.guts(MULTI, wrapper, [CONFIG, API_URL]);
    metadata.imports!.push(UrlModule, BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get<string>(API_URL)).toBe('/api');
    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('does not apply a superseded wrapper exclusion through earlier providers', () => {
    const metadata = ngMocks.guts(
      MULTI,
      [OtherBaseModule, first],
      CONFIG,
    );
    metadata.imports!.push(BaseModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['other', 'base']);
  });

  it('drops the choices of a copied wrapper superseded by the real module', () => {
    const metadata = ngMocks.guts(MULTI, first, CONFIG);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!, BaseModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('drops the choices of a superseded wrapper when spreading the full metadata', () => {
    const metadata = ngMocks.guts(MULTI, first, CONFIG);
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, BaseModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('retains nested choices when extending both imports and providers', () => {
    const metadata = ngMocks.guts(MULTI, ParentModule, CONFIG);
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, OtherModule],
      providers: [
        ...metadata.providers!,
        { provide: MULTI, useValue: 'last', multi: true },
      ],
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'last']);
  });

  it('retains nested wrapper choices when adding an import to a copy', () => {
    const metadata = ngMocks.guts(MULTI, ParentModule, CONFIG);
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, OtherModule],
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('retains nested bare import choices when adding an import to a copy', () => {
    const metadata = ngMocks.guts(MULTI, BareParentModule, CONFIG);
    TestBed.configureTestingModule(metadata);
    expect(metadata.imports![0]).toBe(getMockedNgDefOf(BaseModule));
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
    TestBed.resetTestingModule();

    // The real import makes TestBed resolve the same mock again.
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, OtherModule],
      providers: [...metadata.providers!],
    });
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('retains the wrapper choices when adding an import to a copy', () => {
    const metadata = ngMocks.guts(MULTI, first, CONFIG);
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, OtherModule],
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('reuses a bare mock without applying unrelated choices to a second request', () => {
    const firstRequest = ngMocks.guts(
      MULTI,
      BareParentModule,
      CONFIG,
    );
    const secondRequest = ngMocks.guts(MULTI, BareParentModule, [
      CONFIG,
      API_URL,
    ]);
    expect(secondRequest.imports![0]).toBe(firstRequest.imports![0]);

    // Both requests share BaseModule. Only the second request excludes API_URL.
    TestBed.configureTestingModule({
      imports: [...firstRequest.imports!, UrlModule],
    });
    expect(ngMocks.get<string>(API_URL)).toBe('/api');
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('preserves a separate exclusion on a kept sibling of a bare mock', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, UrlModule], BareParentModule, [
        CONFIG,
        API_URL,
      ]),
    );

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('keeps a sibling exclusion when extending the imports of a bare mock', () => {
    const metadata = ngMocks.guts(
      [MULTI, UrlModule],
      BareParentModule,
      [CONFIG, API_URL],
    );
    TestBed.configureTestingModule({
      ...metadata,
      imports: [...metadata.imports!, OtherModule],
      providers: [...metadata.providers!],
    });

    expect(() => ngMocks.get<string>(API_URL)).toThrow();
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base']);
  });

  it('leaves replacement imports independent of a removed sibling', () => {
    @Directive({
      selector: '[kept]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class Kept {}

    // The kept declaration has no connection to the new module's providers.
    const metadata = ngMocks.guts(
      [UrlModule, Kept],
      BareParentModule,
      API_URL,
    );
    TestBed.configureTestingModule({
      ...metadata,
      imports: [MockModule(OtherModule), ReplacementModule],
    });

    expect(ngMocks.get<string>(API_URL)).toBe('/new');
  });

  it('retains independent choices when combining two sets of imports', () => {
    const config = ngMocks.guts(CONFIG, { ngModule: ConfigModule });
    const multi = ngMocks.guts(MULTI, { ngModule: OtherBaseModule });
    TestBed.configureTestingModule({
      imports: [...config.imports!, ...multi.imports!, OtherModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('config');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
  });

  it('retains an explicit choice after a matching global choice expires', () => {
    ngMocks.globalKeep(MULTI);
    try {
      const previous = ngMocks.guts(
        undefined,
        BareParentModule,
        CONFIG,
      );
      const current = ngMocks.guts(MULTI, BareParentModule, CONFIG);
      expect(current.imports![0]).toBe(previous.imports![0]);

      ngMocks.globalWipe(MULTI);
      TestBed.configureTestingModule({
        imports: [...current.imports!, OtherModule],
      });
      expect(ngMocks.get(MULTI)).toEqual(['base']);
      expect(() => ngMocks.get(CONFIG)).toThrow();
    } finally {
      ngMocks.globalWipe(MULTI);
    }
  });

  it('leaves a caller-supplied mock independent of another request', () => {
    const original = MockModule(BaseModule);
    ngMocks.guts([original, MULTI], undefined, CONFIG);

    TestBed.configureTestingModule({
      imports: [original, OtherModule],
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('mocks the same provider in an unpacked module and a later import', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, [AliasModule, { ngModule: BaseModule }]),
    );

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('keeps an explicit mock when unpacked providers precede another import', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [
        CONFIG,
        AliasModule,
        { ngModule: OtherModule },
      ]),
    );
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('applies local choices to a nested wrapper after caching its module', () => {
    MockModule(BaseModule);
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, ParentModule, CONFIG),
    );
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('preserves the original choices when a parent imports a generated module', () => {
    const retained = ngMocks.guts(MULTI, { ngModule: BaseModule })
      .imports![0].ngModule;
    @NgModule({ imports: [retained] })
    class RetainedParent {}

    MockModule(RetainedParent);
    TestBed.configureTestingModule({
      imports: [MockModule(BaseModule)],
    });
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('mocks a module after a parent kept its nested import', () => {
    ngMocks.guts(BaseModule, { ngModule: ParentModule });
    TestBed.configureTestingModule({
      imports: [MockModule(BaseModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('keeps the providers of a cached import through its kept parent', () => {
    ngMocks.globalKeep(ParentModule);
    try {
      MockModule(BaseModule);
      TestBed.configureTestingModule({
        imports: [MockModule(GrandparentModule)],
      });

      expect(ngMocks.get(CONFIG)).toBe('first');
      expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
    } finally {
      ngMocks.globalWipe(ParentModule);
    }
  });

  it('keeps local choices out of later module mocks', () => {
    ngMocks.guts(MULTI, first, CONFIG);
    TestBed.configureTestingModule({
      imports: [MockModule(BaseModule)],
    });
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('clears local choices when a sibling reused an earlier wrapper', () => {
    // Both modules import the same wrapper. The second can reuse the first selection.
    ngMocks.guts(
      MULTI,
      [{ ngModule: ParentModule }, { ngModule: ForwardModule }],
      CONFIG,
    );
    TestBed.configureTestingModule({
      imports: [MockModule(ForwardModule)],
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('reuses the cached module when the wrapper uses default mocks', () => {
    const cached = MockModule(BaseModule);
    const metadata = ngMocks.guts(undefined, first);
    expect(metadata.imports![0].ngModule).toBe(cached);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('keeps an unrelated cached module available for lookup', () => {
    const cached = MockModule(OtherModule);
    const metadata = ngMocks.guts(MULTI, [middle, first], CONFIG);
    expect(metadata.imports![0].ngModule).toBe(cached);
    expect(getMockedNgDefOf(OtherModule)).toBe(cached);
    expect(getMockedNgDefOf(BaseModule)).toBe(
      metadata.imports![1].ngModule,
    );
  });

  it('reuses a generated module while its local choices stay the same', () => {
    const initial = ngMocks.guts(MULTI, first, CONFIG);
    const current = ngMocks.guts(MULTI, first, CONFIG);
    expect(current.imports![0].ngModule).toBe(
      initial.imports![0].ngModule,
    );
  });

  describe('overriding a global keep', () => {
    beforeEach(() => ngMocks.globalKeep(MULTI));
    afterEach(() => ngMocks.globalWipe(MULTI));

    it('applies the local mock to a new module', () => {
      TestBed.configureTestingModule(
        ngMocks.guts(undefined, [MULTI, { ngModule: BaseModule }]),
      );
      expect(() => ngMocks.get(MULTI)).toThrow();
    });

    it('applies a local mock listed after the module', () => {
      TestBed.configureTestingModule(
        ngMocks.guts(undefined, [{ ngModule: BaseModule }, MULTI]),
      );
      expect(() => ngMocks.get(MULTI)).toThrow();
    });

    it('applies the local mock after caching a global keep', () => {
      MockModule(BaseModule);
      TestBed.configureTestingModule(
        ngMocks.guts(undefined, [MULTI, { ngModule: BaseModule }]),
      );
      expect(() => ngMocks.get(MULTI)).toThrow();
    });

    it('restores the global keep after a local mock', () => {
      ngMocks.guts(undefined, [MULTI, { ngModule: BaseModule }]);
      TestBed.configureTestingModule({
        imports: [MockModule(BaseModule)],
      });
      expect(ngMocks.get(MULTI)).toEqual(['base']);
    });

    it('applies the local mock when TestBed mixes the wrapper with a real import', () => {
      TestBed.configureTestingModule(
        ngMocks.guts(OtherModule, [MULTI, { ngModule: BaseModule }]),
      );
      expect(() => ngMocks.get(MULTI)).toThrow();
    });
  });

  it('mocks a globally kept single token from its module recipe in a mixed TestBed', () => {
    ngMocks.globalKeep(CONFIG);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(OtherModule, [CONFIG, { ngModule: BaseModule }]),
      );
      expect(ngMocks.get(CONFIG)).toBe('');
    } finally {
      ngMocks.globalWipe(CONFIG);
    }
  });

  it('restores a locally mocked token over a global exclusion in a mixed TestBed', () => {
    ngMocks.globalExclude(CONFIG);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(OtherModule, [CONFIG, { ngModule: BaseModule }]),
      );
      expect(ngMocks.get(CONFIG)).toBe('');
    } finally {
      ngMocks.globalWipe(CONFIG);
    }
  });

  it('mocks a globally kept string token in a mixed TestBed', () => {
    ngMocks.globalKeep(API_URL);
    try {
      const wrapper = { ngModule: UrlModule };
      TestBed.configureTestingModule(
        ngMocks.guts(undefined, [API_URL, wrapper]),
      );
      expect(ngMocks.get<string>(API_URL)).toBe('');
      TestBed.resetTestingModule();

      // The real import makes TestBed resolve the module providers again.
      TestBed.configureTestingModule(
        ngMocks.guts(OtherModule, [API_URL, wrapper]),
      );
      expect(ngMocks.get<string>(API_URL)).toBe('');
    } finally {
      ngMocks.globalWipe(API_URL);
    }
  });

  it('restores a locally mocked string token over a global exclusion in a mixed TestBed', () => {
    ngMocks.globalExclude(API_URL);
    try {
      const metadata = ngMocks.guts(undefined, [
        API_URL,
        { ngModule: UrlModule },
      ]);
      TestBed.configureTestingModule(metadata);
      expect(ngMocks.get<string>(API_URL)).toBe('');
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        ...metadata,
        imports: [...metadata.imports!, OtherModule],
        providers: [...metadata.providers!],
      });
      expect(ngMocks.get<string>(API_URL)).toBe('');
    } finally {
      ngMocks.globalWipe(API_URL);
    }
  });

  it('keeps module choices when a wrapper token names the resolution map', () => {
    const token = 'ngMocksDepsResolution';
    const wrapper = {
      ngModule: ConfigModule,
      providers: [{ provide: token, useValue: 'real' }],
    };

    TestBed.configureTestingModule(
      ngMocks.guts([OtherModule, CONFIG], [token, wrapper]),
    );

    expect(ngMocks.get<string>(token)).toBe('');
    expect(ngMocks.get(CONFIG)).toBe('config');
  });

  it('updates a cached alias when its target is kept outside the module', () => {
    MockModule(ExternalAliasModule);
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [
        { ngModule: ExternalAliasModule },
        { provide: CONFIG, useValue: 'external' },
      ]),
    );
    expect(ngMocks.get(MULTI)).toEqual(['external']);
  });

  it('updates a cached import when only its wrapper provides the kept token', () => {
    MockModule(AliasConsumerModule);
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, { ngModule: AliasConsumerModule }),
    );
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });

  it('registers module providers before wrapper providers in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [
        BaseModule,
        first,
        { ...middle, ngModule: OtherBaseModule },
      ],
    });
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'other',
      'first',
      'middle',
    ]);
  });

  it('registers module providers before wrapper providers in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [
        BaseModule,
        first,
        { ...middle, ngModule: OtherBaseModule },
      ]),
    );
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'other',
      'first',
      'middle',
    ]);
  });

  it('keeps an alias to a retained token in a wrapper', () => {
    TestBed.configureTestingModule(ngMocks.guts(CONFIG, aliases));
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });

  it('mocks an explicit alias while keeping its target in a wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [MULTI, aliases]),
    );
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('mocks an explicit alias while unpacking a module with a kept target', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [MULTI, AliasModule]),
    );
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('preserves the receiver and identity of a repeated wrapper factory', () => {
    const recipe = {
      provide: forwardRef(() => MULTI),
      multi: true,
      label: 'saved',
      useFactory() {
        return this && this.label;
      },
    };
    const wrapper = {
      ngModule: OtherModule,
      providers: [recipe, recipe],
    };
    TestBed.configureTestingModule({ imports: [wrapper] });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    const metadata = ngMocks.guts(MULTI, wrapper);
    const providers = metadata.imports![0].providers;
    expect(providers.length).toBe(2);
    expect(providers[0]).toBe(providers[1]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(expected);
  });

  it('keeps a direct multi alias to a retained token', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, aliases.providers),
    );
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });

  it('resolves a forwarded provider token once during mock generation', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return CONFIG;
    });
    const recipe = { provide: token, useValue: 'real' };
    const metadata = ngMocks.guts(undefined, recipe);
    expect(reads).toBe(1);
    expect(recipe.provide).toBe(token);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('uses the same forwarded token when filtering and mocking a wrapper', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return CONFIG;
    });
    const recipe = { provide: token, useValue: 'real' };
    const metadata = ngMocks.guts(undefined, {
      ngModule: OtherModule,
      providers: [recipe],
    });
    expect(reads).toBe(1);
    expect(recipe.provide).toBe(token);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps a multi alias when unpacking the module', () => {
    TestBed.configureTestingModule(ngMocks.guts(CONFIG, AliasModule));
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });

  it('keeps a forwarded wrapper in its original position', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [CONFIG, MULTI],
        [forwardRef(() => first), middle],
      ),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('resolves a forwarded wrapper in a module import', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], ForwardModule),
    );
    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('resolves forwarded keep and exclude choices before unpacking a module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        forwardRef(() => CONFIG),
        BaseModule,
        forwardRef(() => MULTI),
      ),
    );
    expect(ngMocks.get(CONFIG)).toBe('base');
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('keeps an alias to a retained token after an earlier bare module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [OtherModule, aliases]),
    );
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });
});
