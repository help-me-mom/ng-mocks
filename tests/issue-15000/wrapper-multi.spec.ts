import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');

@NgModule({})
class OtherModule {}

@NgModule({ providers: [{ provide: CONFIG, useValue: 'sibling' }] })
class SiblingModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:wrapper multi providers', () => {
  it('keeps a TestBed replacement on the generated sibling module', () => {
    const sibling = MockModule(SiblingModule);
    TestBed.overrideModule(sibling, {
      set: {
        providers: [{ provide: CONFIG, useValue: 'replacement' }],
      },
    });
    TestBed.configureTestingModule({
      imports: [OtherModule, sibling],
    });

    expect(ngMocks.get(CONFIG)).toBe('replacement');
  });

  it('avoids extra token reads for a multi factory on a real wrapper', () => {
    const token = new InjectionToken<string[]>('multi');
    let reads = 0;
    const provider = {
      get provide() {
        reads += 1;
        return token;
      },
      multi: true,
      useFactory: () => 'configured',
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Angular can read the key several times when it registers a multi provider.
    TestBed.configureTestingModule({
      imports: [wrapper, SiblingModule],
    });
    expect(ngMocks.get(token)).toEqual(['configured']);
    const expectedReads = reads;
    TestBed.resetTestingModule();

    reads = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
    });
    expect(ngMocks.get(token)).toEqual(['configured']);
    expect(reads).toBeLessThanOrEqual(expectedReads);
  });

  it('preserves a multi factory shared by a real wrapper and TestBed', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      get provide() {
        return token;
      },
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Ivy can share an instance for a repeated provider. Compare with the installed Angular version.
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [provider],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    calls = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
      providers: [provider],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('shares a multi factory with an unset alias between a real wrapper and TestBed', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      get provide() {
        return token;
      },
      multi: true,
      useExisting: undefined,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Angular selects the factory when the alias is unset.
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [provider],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    // Resolving the token getter must preserve Angular's reuse of the provider.
    calls = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
      providers: [provider],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('shares a multi factory when the alias getter returns undefined', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    let reads = 0;
    const provider = {
      get provide() {
        return token;
      },
      multi: true,
      get useExisting() {
        reads += 1;
        return undefined;
      },
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Angular can select the factory without reading the alias.
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [provider],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    const expectedReads = reads;
    TestBed.resetTestingModule();

    calls = 0;
    reads = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
      providers: [provider],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
    expect(reads).toBeLessThanOrEqual(expectedReads);
  });

  it('shares each direct provider with its own wrapper', () => {
    const token = new InjectionToken<object[]>('multi');
    const first = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => ({}),
    };
    const second = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => ({}),
    };
    @NgModule({})
    class SecondModule {}
    const wrappers = [
      { ngModule: OtherModule, providers: [first] },
      { ngModule: SecondModule, providers: [second] },
    ];
    TestBed.configureTestingModule({
      imports: wrappers,
      providers: [first, second],
    });
    const native = ngMocks.get(token);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [...wrappers, MockModule(SiblingModule)],
      providers: [first, second],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(4);
    expect(values[0]).not.toBe(values[1]);
    expect(values[0] === values[2]).toBe(native[0] === native[2]);
    expect(values[1] === values[3]).toBe(native[1] === native[3]);
  });

  it('preserves a multi factory shared by direct and nested wrappers', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      get provide() {
        return token;
      },
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Ivy can share an instance for a repeated provider. Compare with the installed Angular version.
    @NgModule({ imports: [wrapper] })
    class NestedWrapperModule {}
    TestBed.configureTestingModule({
      imports: [NestedWrapperModule, wrapper],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    calls = 0;
    TestBed.configureTestingModule({
      imports: [
        NestedWrapperModule,
        wrapper,
        MockModule(SiblingModule),
      ],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(native.length);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('preserves a multi factory with a forwarded token shared by a real wrapper and TestBed', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    @NgModule({})
    class ForwardedDirectModule {}
    @NgModule({})
    class ForwardedDirectSiblingModule {}
    const wrapper = {
      ngModule: ForwardedDirectModule,
      providers: [provider],
    };

    // Angular can use the provider object as the key for both registrations.
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [provider],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    calls = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(ForwardedDirectSiblingModule)],
      providers: [provider],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('shares a wrapper factory with a provider added in a later TestBed call', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Both calls register the same recipe before Angular creates the injector.
    TestBed.configureTestingModule({
      imports: [wrapper, SiblingModule],
    });
    TestBed.configureTestingModule({ providers: [provider] });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    calls = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
    });
    TestBed.configureTestingModule({ providers: [provider] });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('shares a multi factory with a real wrapper imported in a later TestBed call', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    @NgModule({})
    class LaterModule {}
    const first = { ngModule: OtherModule, providers: [provider] };
    const second = { ngModule: LaterModule, providers: [provider] };

    TestBed.configureTestingModule({
      imports: [first, SiblingModule],
    });
    TestBed.configureTestingModule({ imports: [second] });
    const native = ngMocks.get(token);
    expect(native.length).toBe(2);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    // Only the first call needs to resolve a mock. Both wrappers use the same recipe.
    calls = 0;
    TestBed.configureTestingModule({
      imports: [first, MockModule(SiblingModule)],
    });
    TestBed.configureTestingModule({ imports: [second] });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('keeps distinct multi class providers across two mixed TestBed calls', () => {
    let constructions = 0;
    @Injectable()
    class MultiService {
      public constructor() {
        constructions += 1;
      }
    }
    @NgModule({})
    class EmptySiblingModule {}
    const token = new InjectionToken<MultiService[]>('multi');
    const provider = {
      provide: token,
      multi: true,
      useClass: MultiService,
    };
    const first = { ngModule: OtherModule, providers: [provider] };
    const second = {
      ngModule: OtherModule,
      providers: [{ ...provider }],
    };

    TestBed.configureTestingModule({
      imports: [first, EmptySiblingModule],
    });
    TestBed.configureTestingModule({
      imports: [second, EmptySiblingModule],
    });
    const native = ngMocks.get(token);
    expect(native.length).toBe(2);
    expect(native[0]).not.toBe(native[1]);
    const expectedConstructions = constructions;
    TestBed.resetTestingModule();

    // Both calls reuse the same mock. Each wrapper still registers its own provider.
    constructions = 0;
    const sibling = MockModule(EmptySiblingModule);
    TestBed.configureTestingModule({ imports: [first, sibling] });
    TestBed.configureTestingModule({ imports: [second, sibling] });
    const values = ngMocks.get(token);
    expect(values.length).toBe(native.length);
    expect(values[0]).not.toBe(values[1]);
    expect(constructions).toBe(expectedConstructions);
  });

  it('shares a wrapper factory with a provider from an earlier TestBed call', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Both calls register the same recipe before Angular creates the injector.
    TestBed.configureTestingModule({ providers: [provider] });
    TestBed.configureTestingModule({
      imports: [wrapper, SiblingModule],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    calls = 0;
    TestBed.configureTestingModule({ providers: [provider] });
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('waits for injector creation to resolve a direct provider without a wrapper', () => {
    const token = new InjectionToken<string[]>('multi');
    let ready = false;
    const provider = forwardRef(() => {
      if (!ready) {
        throw new Error('provider read before initialization');
      }
      return { provide: token, multi: true, useValue: 'configured' };
    });

    // Neither import needs the direct provider during configuration.
    TestBed.configureTestingModule({
      imports: [OtherModule, MockModule(SiblingModule)],
      providers: [provider],
    });
    ready = true;
    expect(ngMocks.get(token)).toEqual(['configured']);
  });

  it('waits for injector creation to resolve an unrelated provider beside a shared wrapper factory', () => {
    const token = new InjectionToken<object[]>('multi');
    const other = new InjectionToken<string>('other');
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => ({}),
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };
    const forwarded = forwardRef(() => provider);
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [forwarded],
    });
    const native = ngMocks.get(token);
    TestBed.resetTestingModule();

    // Sharing the factory must not resolve another provider before it is ready.
    let ready = false;
    const unrelated = forwardRef(() => {
      if (!ready) {
        throw new Error('provider read before initialization');
      }
      return { provide: other, useValue: 'configured' };
    });
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
      providers: [unrelated, forwarded],
    });
    ready = true;
    expect(ngMocks.get(other)).toBe('configured');
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('shares a multi factory when TestBed forwards the whole provider', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    let reads = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const forwarded = forwardRef(() => provider);
    const unrelated = forwardRef(() => {
      reads += 1;
      return { provide: 'other', useValue: 'real' };
    });
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    // Compare the shared instance and the reads of an unrelated provider with native TestBed.
    TestBed.configureTestingModule({
      imports: [wrapper],
      providers: [unrelated, forwarded],
    });
    // The real-only configuration can read providers while discovering defaults.
    // Compare injector reads independently of that configuration pass.
    reads = 0;
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    const expectedReads = reads;
    TestBed.resetTestingModule();

    calls = 0;
    reads = 0;
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
      providers: [unrelated, forwarded],
    });
    expect(reads).toBe(0);
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
    expect(reads).toBe(expectedReads);
  });

  it('preserves a multi factory with a forwarded token shared by direct and nested wrappers', () => {
    const token = new InjectionToken<object[]>('multi');
    let calls = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    @NgModule({})
    class ForwardedNestedModule {}
    const wrapper = {
      ngModule: ForwardedNestedModule,
      providers: [provider],
    };
    @NgModule({ imports: [wrapper] })
    class ForwardedWrapperParentModule {}
    @NgModule({})
    class ForwardedNestedSiblingModule {}

    // Compare the shared wrapper with the same import order in native TestBed.
    TestBed.configureTestingModule({
      imports: [ForwardedWrapperParentModule, wrapper],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    TestBed.resetTestingModule();

    calls = 0;
    TestBed.configureTestingModule({
      imports: [
        ForwardedWrapperParentModule,
        wrapper,
        MockModule(ForwardedNestedSiblingModule),
      ],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(native.length);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
    expect(calls).toBe(expectedCalls);
  });

  it('preserves a shared multi factory after excluding another wrapper provider', () => {
    const token = new InjectionToken<object[]>('multi');
    const excluded = new InjectionToken<string>('excluded');
    let calls = 0;
    const provider = {
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return {};
      },
    };
    const wrapper = {
      ngModule: OtherModule,
      providers: [provider, { provide: excluded, useValue: 'real' }],
    };
    @NgModule({ imports: [wrapper] })
    class FilteredWrapperModule {}

    TestBed.configureTestingModule({
      imports: [FilteredWrapperModule, wrapper],
    });
    const native = ngMocks.get(token);
    const expectedCalls = calls;
    expect(ngMocks.get(excluded)).toBe('real');
    TestBed.resetTestingModule();

    // Both imports must still share the same factory after the provider list changes.
    calls = 0;
    ngMocks.globalExclude(excluded);
    try {
      TestBed.configureTestingModule({
        imports: [
          FilteredWrapperModule,
          wrapper,
          MockModule(SiblingModule),
        ],
      });
      const values = ngMocks.get(token);
      expect(() => ngMocks.get(excluded)).toThrow();
      expect(values.length).toBe(native.length);
      expect(values[0] === values[1]).toBe(native[0] === native[1]);
      expect(calls).toBe(expectedCalls);
    } finally {
      ngMocks.globalWipe(excluded);
    }
  });

  it('keeps separate multi providers that use the same factory', () => {
    const token = new InjectionToken<object[]>('multi');
    const provider = {
      get provide() {
        return token;
      },
      multi: true,
      useFactory: () => ({}),
    };
    const wrapper = { ngModule: OtherModule, providers: [provider] };

    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
      providers: [{ ...provider }],
    });
    const values = ngMocks.get(token);
    expect(values.length).toBe(2);
    expect(values[0]).not.toBe(values[1]);
  });
});
