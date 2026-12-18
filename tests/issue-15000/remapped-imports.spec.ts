import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

const API_URL = new InjectionToken<string>('api-url');
const MULTI = new InjectionToken<string[]>('multi');

@NgModule({})
class BaseModule {}

@NgModule({})
class OtherModule {}

@NgModule({ providers: [{ provide: API_URL, useValue: '/api' }] })
class UrlModule {}

@NgModule({ providers: [{ provide: API_URL, useValue: '/new' }] })
class ReplacementModule {}

@NgModule({
  providers: [{ provide: MULTI, useValue: 'other', multi: true }],
})
class OtherBaseModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:remapped imports', () => {
  it('matches TestBed when removing copies from a remapped import before another configuration', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const wrapped = {
      ngModule: OtherModule,
      providers: [shared, shared],
    };
    const copy = {
      ngModule: OtherModule,
      providers: [{ ...shared }, { ...shared }],
    };
    TestBed.configureTestingModule({
      imports: [BaseModule, OtherModule],
    })
      .overrideModule(BaseModule, { set: { imports: [wrapped] } })
      .overrideModule(BaseModule, { remove: { imports: [copy] } });
    TestBed.configureTestingModule({ imports: [OtherBaseModule] });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [BaseModule, MockModule(OtherModule)],
    })
      .overrideModule(BaseModule, { set: { imports: [wrapped] } })
      .overrideModule(BaseModule, { remove: { imports: [copy] } });
    TestBed.configureTestingModule({ imports: [OtherBaseModule] });
    expect(ngMocks.get(MULTI)).toEqual(expected);
  });

  it('keeps the native removal when only the next configuration supplies the mock', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const wrapped = {
      ngModule: OtherModule,
      providers: [shared, shared],
    };
    const copy = {
      ngModule: OtherModule,
      providers: [{ ...shared }, { ...shared }],
    };
    TestBed.configureTestingModule({
      imports: [BaseModule, OtherBaseModule],
    })
      .overrideModule(BaseModule, { set: { imports: [wrapped] } })
      .overrideModule(BaseModule, { remove: { imports: [copy] } });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [BaseModule, OtherBaseModule],
    })
      .overrideModule(BaseModule, { set: { imports: [wrapped] } })
      .overrideModule(BaseModule, { remove: { imports: [copy] } });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });
    expect(ngMocks.get(MULTI)).toEqual(expected);
  });

  it('uses the edited imports when a later override adds a module', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });

    // Remapping OtherModule must keep the original array live.
    const imports = [UrlModule, OtherModule];
    TestBed.overrideModule(BaseModule, { set: { imports } });
    imports[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
  });

  it('uses the edited imports when a later override adds a provider', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });

    const imports = [UrlModule, OtherModule];
    TestBed.overrideModule(BaseModule, { set: { imports } });
    imports[0] = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      add: {
        providers: [
          { provide: MULTI, useValue: 'other', multi: true },
        ],
      },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
  });

  it('keeps the selected mock when a wrapper exposes its module through a proxy', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    const mock = MockModule(OtherModule);
    TestBed.configureTestingModule({ imports: [mock] });

    // The module is readable, but has no descriptor. Providers are optional.
    const wrapper = new Proxy(
      { ngModule: OtherModule },
      {
        getOwnPropertyDescriptor: () => undefined,
      },
    );
    TestBed.overrideModule(BaseModule, {
      set: { imports: [wrapper] },
    });
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    expect(ngMocks.get(MULTI)).toEqual(['other']);
    expect(ngMocks.get(mock)).toBeDefined();
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('uses the current target of a remapped forward reference', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    const mock = MockModule(OtherModule);
    TestBed.configureTestingModule({ imports: [mock] });

    // Both references start with the same mock. Only the first target changes.
    let target = OtherModule;
    const reference = forwardRef(() => target);
    TestBed.overrideModule(BaseModule, {
      set: { imports: [reference, forwardRef(() => OtherModule)] },
    });
    target = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
    expect(ngMocks.get(mock)).toBeDefined();
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('follows a remapped forward reference when TestBed is configured again', () => {
    let target = OtherModule;
    const reference = forwardRef(() => target);
    // UrlModule supplies the fallback if Angular already resolved the import.
    TestBed.configureTestingModule({
      imports: [UrlModule, BaseModule],
    });
    TestBed.configureTestingModule({ imports: [OtherModule] });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [reference] },
    });
    target = ReplacementModule;
    TestBed.configureTestingModule({ imports: [OtherBaseModule] });
    const expected = ngMocks.get(API_URL);
    TestBed.resetTestingModule();

    target = OtherModule;
    TestBed.configureTestingModule({
      imports: [UrlModule, BaseModule],
    });
    const mock = MockModule(OtherModule);
    TestBed.configureTestingModule({ imports: [mock] });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [reference] },
    });
    target = ReplacementModule;
    TestBed.configureTestingModule({ imports: [OtherBaseModule] });

    expect(ngMocks.get(API_URL)).toBe(expected);
    expect(ngMocks.get(mock)).toBeDefined();
    expect(() => ngMocks.get(OtherModule)).toThrow();
  });

  it('selects the mock of the new forward reference target', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    const replacement = MockModule(ReplacementModule);
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule), replacement],
    });
    TestBed.overrideModule(replacement, {
      add: {
        providers: [
          { provide: MULTI, useValue: 'mock', multi: true },
        ],
      },
    });

    let target = OtherModule;
    TestBed.overrideModule(BaseModule, {
      set: { imports: [forwardRef(() => target)] },
    });
    target = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    // The nested import must register the replacement before the later direct import.
    expect(ngMocks.get(MULTI)).toEqual(['mock', 'other']);
    expect(() => ngMocks.get(ReplacementModule)).toThrow();
  });

  it('matches native TestBed reads when removing a remapped forward reference', () => {
    let reads = 0;
    // Angular can call anonymous references when it names them for removal.
    const readModule = () => {
      reads += 1;
      return OtherModule;
    };
    const reference = forwardRef(readModule);
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [reference] },
    });
    reads = 0;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [reference] },
    });
    expect(() => ngMocks.get(OtherModule)).toThrow();
    const expected = reads;
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [BaseModule] });
    const mock = MockModule(OtherModule);
    TestBed.configureTestingModule({ imports: [mock] });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [reference] },
    });
    reads = 0;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [reference] },
    });

    expect(ngMocks.get(mock)).toBeDefined();
    expect(() => ngMocks.get(OtherModule)).toThrow();
    expect(reads).toBe(expected);
  });

  it('matches native TestBed reads when removing a group of remapped imports', () => {
    let reads = 0;
    const readModule = () => {
      reads += 1;
      return OtherModule;
    };
    const group = [forwardRef(readModule)];
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [group] },
    });
    reads = 0;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [group] },
    });
    expect(() => ngMocks.get(OtherModule)).toThrow();
    const expected = reads;
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [BaseModule] });
    const mock = MockModule(OtherModule);
    TestBed.configureTestingModule({ imports: [mock] });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [group] },
    });
    // TestBed removes the whole group before it needs the nested module.
    reads = 0;
    TestBed.overrideModule(BaseModule, {
      remove: { imports: [group] },
    });

    expect(ngMocks.get(mock)).toBeDefined();
    expect(() => ngMocks.get(OtherModule)).toThrow();
    expect(reads).toBe(expected);
  });

  it('uses the current module of a remapped wrapper without providers', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });

    const wrapper = { ngModule: OtherModule };
    TestBed.overrideModule(BaseModule, {
      set: { imports: [wrapper] },
    });
    wrapper.ngModule = ReplacementModule;
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
  });

  it('leaves a queued wrapper idle when its parent is never imported', () => {
    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers(): never {
        reads += 1;
        throw new Error('Unused providers');
      },
    };
    TestBed.overrideModule(BaseModule, {
      add: { imports: [wrapper] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });

    expect(() => ngMocks.get(API_URL)).toThrow();
    expect(reads).toBe(0);
  });

  it('leaves a late wrapper idle when only its sibling mock is imported', () => {
    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers(): never {
        reads += 1;
        throw new Error('Unused providers');
      },
    };
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });
    TestBed.overrideModule(BaseModule, {
      add: { imports: [wrapper] },
    });

    expect(() => ngMocks.get(API_URL)).toThrow();
    expect(reads).toBe(0);
  });

  it('reads a queued wrapper once when configuring the real parent', () => {
    const direct = {
      ngModule: OtherModule,
      providers: [{ provide: MULTI, useValue: '1', multi: true }],
    };
    TestBed.overrideModule(BaseModule, {
      add: { imports: [direct, direct] },
    });
    TestBed.configureTestingModule({
      imports: [OtherModule, BaseModule],
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        reads += 1;
        return [
          { provide: MULTI, useValue: String(reads), multi: true },
        ];
      },
    };
    TestBed.overrideModule(BaseModule, {
      add: { imports: [wrapper, wrapper] },
    });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule), BaseModule],
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(MULTI)[0]).toBe('1');
    expect(reads).toBe(1);
  });

  it('reads a queued wrapper once when configuring a generated parent', () => {
    let reads = 0;
    const excluded = new InjectionToken<string>('excluded');
    @NgModule({
      providers: [{ provide: excluded, useValue: 'real' }],
    })
    class KeptModule {}
    @NgModule({ imports: [KeptModule] })
    class ParentModule {}
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        reads += 1;
        return [
          { provide: MULTI, useValue: String(reads), multi: true },
        ];
      },
    };

    ngMocks.globalKeep(KeptModule);
    ngMocks.globalExclude(excluded);
    try {
      const parent = MockModule(ParentModule);
      const sibling = MockModule(OtherModule);
      TestBed.overrideModule(KeptModule, {
        add: { imports: [wrapper, wrapper] },
      });
      TestBed.configureTestingModule({ imports: [parent, sibling] });

      expect(ngMocks.get(MULTI)).toEqual(['1', '1']);
      expect(reads).toBe(1);
      expect(() => ngMocks.get(excluded)).toThrow();
    } finally {
      ngMocks.globalWipe(excluded);
      ngMocks.globalWipe(KeptModule);
    }
  });

  it('reads a repeated wrapper once when correcting an earlier override', () => {
    let reads = 0;
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        reads += 1;
        return [
          { provide: MULTI, useValue: String(reads), multi: true },
        ];
      },
    };
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule), BaseModule],
    });
    TestBed.overrideModule(BaseModule, {
      set: { imports: [OtherModule] },
    });
    TestBed.overrideModule(BaseModule, {
      add: { imports: [wrapper, wrapper] },
    });

    expect(ngMocks.get(MULTI)).toEqual(['1', '1']);
    expect(reads).toBe(1);
  });

  it('reads the current provider list from a remapped wrapper getter', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });

    let providers = [{ provide: API_URL, useValue: '/old' }];
    const wrapper = {
      ngModule: OtherModule,
      get providers() {
        return providers;
      },
      set providers(value: typeof providers) {
        providers = value;
      },
    };
    TestBed.overrideModule(BaseModule, {
      set: { imports: [wrapper] },
    });
    wrapper.providers = [{ provide: API_URL, useValue: '/new' }];
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
  });

  it('uses the current providers of a remapped wrapper when adding an import', () => {
    TestBed.configureTestingModule({ imports: [BaseModule] });
    TestBed.configureTestingModule({
      imports: [MockModule(OtherModule)],
    });

    const wrapper = {
      ngModule: OtherModule,
      providers: [{ provide: API_URL, useValue: '/old' }],
    };
    TestBed.overrideModule(BaseModule, {
      set: { imports: [wrapper] },
    });
    wrapper.providers = [{ provide: API_URL, useValue: '/new' }];
    TestBed.overrideModule(BaseModule, {
      add: { imports: [OtherBaseModule] },
    });

    expect(ngMocks.get(API_URL)).toBe('/new');
    expect(ngMocks.get(MULTI)).toEqual(['other']);
  });
});
