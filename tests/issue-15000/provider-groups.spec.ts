import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');
const MULTI = new InjectionToken<string[]>('multi');

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:provider groups', () => {
  it('leaves a mocked factory unread when TestBed removes a class provider', () => {
    let reads = 0;
    const token = new InjectionToken<object>('factory');
    class RemovedService {}
    @NgModule({
      providers: [
        {
          provide: token,
          get useFactory() {
            reads += 1;
            return () => ({ value: 'real' });
          },
        },
        RemovedService,
      ],
    })
    class FactoryModule {}

    // Matching the class must not evaluate the original factory behind the mock.
    TestBed.configureTestingModule(
      ngMocks.guts(FactoryModule, token),
    ).overrideModule(FactoryModule, {
      remove: { providers: [RemovedService] },
    });

    expect(() => ngMocks.get(RemovedService)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('leaves a mocked factory behind a token getter unread during class removal', () => {
    let reads = 0;
    const token = new InjectionToken<object>('factory');
    class RemovedService {}
    @NgModule({
      providers: [
        {
          get provide() {
            return token;
          },
          get useFactory() {
            reads += 1;
            return () => ({ value: 'real' });
          },
        },
        RemovedService,
      ],
    })
    class GetterClassModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(GetterClassModule, token),
    ).overrideModule(GetterClassModule, {
      remove: { providers: [RemovedService] },
    });

    expect(() => ngMocks.get(RemovedService)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('leaves a factory behind a token getter unread when removing another recipe', () => {
    let reads = 0;
    const token = new InjectionToken<object>('factory');
    const removed = { provide: CONFIG, useValue: 'removed' };
    @NgModule({
      providers: [
        {
          get provide() {
            return token;
          },
          get useFactory() {
            reads += 1;
            return () => ({ value: 'real' });
          },
        },
        removed,
      ],
    })
    class GetterRecipeModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(GetterRecipeModule, token),
    ).overrideModule(GetterRecipeModule, {
      remove: { providers: [{ ...removed }] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('leaves a mocked factory unread when TestBed removes a copied value provider', () => {
    let reads = 0;
    const token = new InjectionToken<object>('factory');
    const removed = { provide: CONFIG, useValue: 'removed' };
    @NgModule({
      providers: [
        {
          provide: token,
          get useFactory() {
            reads += 1;
            return () => ({ value: 'real' });
          },
        },
        removed,
      ],
    })
    class CopiedProviderModule {}

    // Comparing the copy must leave the unrelated factory behind the mock unread.
    TestBed.configureTestingModule(
      ngMocks.guts(CopiedProviderModule, token),
    ).overrideModule(CopiedProviderModule, {
      remove: { providers: [{ ...removed }] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('leaves a mocked factory unread when removing another wrapper of the same module', () => {
    let reads = 0;
    const token = new InjectionToken<object>('factory');
    @NgModule({})
    class WrappedModule {}
    const retained = {
      ngModule: WrappedModule,
      providers: [
        {
          provide: token,
          get useFactory() {
            reads += 1;
            return () => ({ value: 'real' });
          },
        },
      ],
    };
    const removed = {
      ngModule: WrappedModule,
      providers: [{ provide: CONFIG, useFactory: () => 'removed' }],
    };
    @NgModule({ imports: [retained, removed] })
    class WrapperParentModule {}

    // The provider tokens distinguish the wrappers without reading the real factory.
    TestBed.configureTestingModule(
      ngMocks.guts(WrapperParentModule, token),
    ).overrideModule(WrapperParentModule, {
      remove: { imports: [{ ...removed }] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('leaves a mocked factory behind a provider list getter unread during wrapper removal', () => {
    let reads = 0;
    const token = new InjectionToken<object>('factory');
    @NgModule({})
    class GetterWrappedModule {}
    const providers = [
      {
        provide: token,
        get useFactory() {
          reads += 1;
          return () => ({ value: 'real' });
        },
      },
    ];
    const retained = {
      ngModule: GetterWrappedModule,
      get providers() {
        return providers;
      },
    };
    const removed = {
      ngModule: GetterWrappedModule,
      providers: [{ provide: CONFIG, useValue: 'removed' }],
    };
    @NgModule({ imports: [retained, removed] })
    class GetterWrapperParentModule {}

    // The getter exposes the provider token without reading the real factory.
    TestBed.configureTestingModule(
      ngMocks.guts(GetterWrapperParentModule, token),
    ).overrideModule(GetterWrapperParentModule, {
      remove: { imports: [{ ...removed }] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('leaves a nested mock factory unread when TestBed removes a class', () => {
    let reads = 0;
    const token = new InjectionToken<object>('nested');
    class RemovedService {}
    @NgModule({
      providers: [
        [
          {
            provide: token,
            get useFactory() {
              reads += 1;
              return () => ({ value: 'real' });
            },
          },
        ],
        RemovedService,
      ],
    })
    class FactoryGroupModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(FactoryGroupModule, token),
    ).overrideModule(FactoryGroupModule, {
      remove: { providers: [RemovedService] },
    });

    expect(() => ngMocks.get(RemovedService)).toThrow();
    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });

  it('removes a copy of a value provider with a token getter', () => {
    const other = new InjectionToken<string>('other');
    const removed = {
      get provide() {
        return CONFIG;
      },
      useValue: 'removed',
    };
    @NgModule({
      providers: [removed, { provide: other, useValue: 'base' }],
    })
    class GetterTokenModule {}

    // The copy has a data property where the original has a getter.
    TestBed.configureTestingModule(
      ngMocks.guts(GetterTokenModule, other),
    ).overrideModule(GetterTokenModule, {
      remove: { providers: [{ ...removed }] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(other)).toBe('');
  });

  it('removes a group containing the same getter-backed wrapper twice', () => {
    const other = new InjectionToken<string>('other');
    @NgModule({})
    class RepeatedGetterModule {}
    const providers = [{ provide: CONFIG, useValue: 'removed' }];
    const wrapper = {
      get ngModule() {
        return RepeatedGetterModule;
      },
      get providers() {
        return providers;
      },
    };
    @NgModule({
      imports: [[wrapper, wrapper]],
      providers: [{ provide: other, useValue: 'base' }],
    })
    class RepeatedGetterParentModule {}

    // Both positions in the copy refer to the same entry, as in the original group.
    const copy = { ...wrapper };
    TestBed.configureTestingModule(
      ngMocks.guts(RepeatedGetterParentModule, other),
    ).overrideModule(RepeatedGetterParentModule, {
      remove: { imports: [[copy, copy]] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(other)).toBe('');
  });

  it('keeps a group that matches the removal only after resolving a provider', () => {
    const provider = {
      provide: MULTI,
      useValue: 'kept',
      multi: true,
    };
    const removed = [provider];
    @NgModule({
      providers: [
        removed,
        [forwardRef(() => provider)],
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class ResolvedGroupModule {}

    // Applying the same removal to the resolved groups would remove both.
    TestBed.configureTestingModule(
      ngMocks.guts(ResolvedGroupModule, CONFIG),
    ).overrideModule(ResolvedGroupModule, {
      remove: { providers: [removed] },
    });

    expect(ngMocks.get(MULTI)).toEqual(['kept']);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('removes a nested wrapper with a provider list getter', () => {
    const other = new InjectionToken<string>('other');
    @NgModule({})
    class NestedGetterModule {}
    const wrapped = {
      ngModule: NestedGetterModule,
      get providers() {
        return [{ provide: CONFIG, useValue: 'removed' }];
      },
    };
    @NgModule({
      imports: [[wrapped]],
      providers: [{ provide: other, useValue: 'base' }],
    })
    class ParentModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(ParentModule, other),
    ).overrideModule(ParentModule, {
      remove: { imports: [[{ ...wrapped }]] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(other)).toBe('');
  });

  it('removes a nested token getter when its copy has a value property', () => {
    const other = new InjectionToken<string>('other');
    const removed = {
      get provide() {
        return CONFIG;
      },
      useValue: 'removed',
    };
    @NgModule({
      providers: [
        [{ ...removed }],
        { provide: other, useValue: 'base' },
      ],
    })
    class NestedGetterTokenModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(NestedGetterTokenModule, other),
    ).overrideModule(NestedGetterTokenModule, {
      remove: { providers: [[removed]] },
    });

    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(ngMocks.get(other)).toBe('');
  });

  it('removes a nested provider group by its outer entry after mocking a token', () => {
    const group = [
      [{ provide: CONFIG, useValue: 'base' }],
      { provide: MULTI, useValue: 'removed', multi: true },
    ];
    @NgModule({
      providers: [
        group,
        { provide: MULTI, useValue: 'kept', multi: true },
      ],
    })
    class NestedModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(NestedModule, CONFIG),
    ).overrideModule(NestedModule, {
      remove: { providers: [group] },
    });

    expect(ngMocks.get(MULTI)).toEqual(['kept']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('removes a group of forwarded providers after mocking a sibling', () => {
    const group = [
      forwardRef(() => ({
        provide: MULTI,
        multi: true,
        useValue: 'removed',
      })),
    ];
    @NgModule({
      providers: [
        group,
        { provide: MULTI, useValue: 'kept', multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class ForwardedGroupModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(ForwardedGroupModule, CONFIG),
    ).overrideModule(ForwardedGroupModule, {
      remove: { providers: [group] },
    });

    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(MULTI)).toEqual(['kept']);
  });

  it('does not restore a removed group when mocking one of its providers', () => {
    const group = [
      { provide: MULTI, useValue: 'removed', multi: true },
      { provide: CONFIG, useValue: 'base' },
    ];
    @NgModule({
      providers: [
        group,
        { provide: MULTI, useValue: 'kept', multi: true },
      ],
    })
    class MockedGroupModule {}

    TestBed.overrideModule(MockedGroupModule, {
      remove: { providers: [group] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(MockedGroupModule, CONFIG),
    );

    expect(ngMocks.get(MULTI)).toEqual(['kept']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('removes a group after mocking one of its providers', () => {
    const group = [
      { provide: MULTI, useValue: 'removed', multi: true },
      { provide: CONFIG, useValue: 'base' },
    ];
    @NgModule({
      providers: [
        group,
        { provide: MULTI, useValue: 'kept', multi: true },
      ],
    })
    class RewrittenGroupModule {}

    // TestBed receives the original group after ngMocks.guts changes CONFIG.
    TestBed.configureTestingModule(
      ngMocks.guts(RewrittenGroupModule, CONFIG),
    ).overrideModule(RewrittenGroupModule, {
      remove: { providers: [group] },
    });

    expect(ngMocks.get(MULTI)).toEqual(['kept']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('matches a copied group before mocking a provider and adding a replacement', () => {
    const group = [
      { provide: MULTI, useValue: 'removed', multi: true },
      { provide: CONFIG, useValue: 'base' },
    ];
    const replacement = { provide: CONFIG, useValue: 'replacement' };
    @NgModule({ providers: [group, replacement] })
    class CopiedGroupModule {}

    // TestBed compares the copied group by value. The re-added recipe must remain real.
    TestBed.overrideModule(CopiedGroupModule, {
      remove: { providers: [[...group], replacement] },
      add: {
        providers: [
          { provide: MULTI, useValue: 'added', multi: true },
          replacement,
        ],
      },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(CopiedGroupModule, CONFIG),
    );

    expect(ngMocks.get(MULTI)).toEqual(['added']);
    expect(ngMocks.get(CONFIG)).toBe('replacement');
  });

  it('removes only the original group when excluding a provider makes two groups equal', () => {
    const retained = [
      { provide: MULTI, useValue: 'shared', multi: true },
    ];
    const group = [
      ...retained,
      { provide: CONFIG, useValue: 'base' },
    ];
    @NgModule({ providers: [group, retained] })
    class ExcludedGroupModule {}

    TestBed.overrideModule(ExcludedGroupModule, {
      remove: { providers: [group] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ExcludedGroupModule, null, CONFIG),
    );

    // Angular compares the complete group before the exclusion changes it.
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('keeps a group that matches an earlier removal only after exclusion', () => {
    const removed = [
      { provide: MULTI, useValue: 'shared', multi: true },
    ];
    const group = [...removed, { provide: CONFIG, useValue: 'base' }];
    @NgModule({ providers: [removed, group] })
    class RetainedGroupModule {}

    TestBed.overrideModule(RetainedGroupModule, {
      remove: { providers: [removed] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(RetainedGroupModule, null, CONFIG),
    );

    // Applying the same removal again would now remove the other group.
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('removes earlier additions without discarding a changed group', () => {
    const removed = [
      { provide: MULTI, useValue: 'shared', multi: true },
    ];
    const group = [...removed, { provide: CONFIG, useValue: 'base' }];
    @NgModule({ providers: [removed, group] })
    class AddedGroupModule {}

    const temporary = {
      provide: MULTI,
      useValue: 'temporary',
      multi: true,
    };
    TestBed.overrideModule(AddedGroupModule, {
      add: {
        providers: [
          temporary,
          { provide: MULTI, useValue: 'added', multi: true },
        ],
      },
    }).overrideModule(AddedGroupModule, {
      remove: { providers: [removed, temporary] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(AddedGroupModule, null, CONFIG),
    );

    // The later removal also applies to the temporary provider.
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'added']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });
});
