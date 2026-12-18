import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');
const MULTI = new InjectionToken<string[]>('multi');

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:repeated providers', () => {
  it('matches TestBed when removing separate copies of a repeated provider', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [shared, shared],
        { provide: MULTI, useValue: 'kept', multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class RepeatedProviderModule {}

    // Older TestBed versions compare repeated objects by value.
    TestBed.configureTestingModule({
      imports: [RepeatedProviderModule],
    }).overrideModule(RepeatedProviderModule, {
      remove: { providers: [copies] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(RepeatedProviderModule, CONFIG),
    ).overrideModule(RepeatedProviderModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('matches TestBed when a value provider contains the same record twice', () => {
    const item = { label: 'shared' };
    const values = new InjectionToken<object[]>('values');
    const recipe = {
      provide: values,
      useValue: [item, item],
      multi: true,
    };
    const copy = { ...recipe, useValue: [{ ...item }, { ...item }] };
    @NgModule({
      providers: [
        recipe,
        { provide: values, useValue: ['kept'], multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class RepeatedValueModule {}

    TestBed.configureTestingModule({
      imports: [RepeatedValueModule],
    }).overrideModule(RepeatedValueModule, {
      remove: { providers: [copy] },
    });
    const expected = ngMocks.get(values);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(RepeatedValueModule, CONFIG),
    ).overrideModule(RepeatedValueModule, {
      remove: { providers: [copy] },
    });
    expect(ngMocks.get(values)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('matches TestBed when removing copies of repeated providers in a wrapped import', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const config = { provide: CONFIG, useValue: 'base' };
    @NgModule({})
    class ChildModule {}
    const wrapped = {
      ngModule: ChildModule,
      providers: [shared, shared, config],
    };
    const copy = {
      ngModule: ChildModule,
      providers: [{ ...shared }, { ...shared }, config],
    };
    @NgModule({
      imports: [wrapped],
      providers: [{ provide: MULTI, useValue: 'kept', multi: true }],
    })
    class ParentModule {}

    TestBed.configureTestingModule({
      imports: [ParentModule],
    }).overrideModule(ParentModule, {
      remove: { imports: [copy] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(ParentModule, null, CONFIG),
    ).overrideModule(ParentModule, {
      remove: { imports: [copy] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('matches a queued wrapped import removal before adding another copy', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const config = { provide: CONFIG, useValue: 'base' };
    @NgModule({})
    class QueuedChildModule {}
    const wrapped = {
      ngModule: QueuedChildModule,
      providers: [shared, shared, config],
    };
    const copy = {
      ngModule: QueuedChildModule,
      providers: [{ ...shared }, { ...shared }, config],
    };
    @NgModule({ imports: [wrapped] })
    class QueuedParentModule {}

    TestBed.overrideModule(QueuedParentModule, {
      remove: { imports: [copy] },
      add: { imports: [copy] },
    });
    TestBed.configureTestingModule({ imports: [QueuedParentModule] });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.overrideModule(QueuedParentModule, {
      remove: { imports: [copy] },
      add: { imports: [copy] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(QueuedParentModule, null, CONFIG),
    );

    expect(ngMocks.get(MULTI)).toEqual(expected);
    // The exclusion applies to all imports present when guts builds the module.
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('matches TestBed when removing repeated providers inside nested groups', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [[shared, shared]],
        { provide: MULTI, useValue: 'kept', multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class NestedProviderModule {}

    TestBed.configureTestingModule({
      imports: [NestedProviderModule],
    }).overrideModule(NestedProviderModule, {
      remove: { providers: [[copies]] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(NestedProviderModule, CONFIG),
    ).overrideModule(NestedProviderModule, {
      remove: { providers: [[copies]] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('removes copies alongside an unrelated mock group of the same size', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [shared, shared],
        [
          { provide: MULTI, useValue: 'kept', multi: true },
          { provide: CONFIG, useValue: 'base' },
        ],
      ],
    })
    class MixedProviderModule {}

    TestBed.configureTestingModule({
      imports: [MixedProviderModule],
    }).overrideModule(MixedProviderModule, {
      remove: { providers: [copies] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(MixedProviderModule, CONFIG),
    ).overrideModule(MixedProviderModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('removes copies when an exclusion leaves the same tokens with different values', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [shared, shared],
        [
          { provide: MULTI, useValue: 'a', multi: true },
          { provide: MULTI, useValue: 'b', multi: true },
          { provide: CONFIG, useValue: 'base' },
        ],
      ],
    })
    class ExcludedSiblingModule {}

    TestBed.configureTestingModule({
      imports: [ExcludedSiblingModule],
    }).overrideModule(ExcludedSiblingModule, {
      remove: { providers: [copies] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(ExcludedSiblingModule, null, CONFIG),
    ).overrideModule(ExcludedSiblingModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('preserves repeated nested arrays when TestBed compares the group', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const inner = [shared];
    const copies = [[shared], [shared]];
    @NgModule({
      providers: [
        [inner, inner],
        { provide: MULTI, useValue: 'kept', multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class RepeatedArrayModule {}

    TestBed.configureTestingModule({
      imports: [RepeatedArrayModule],
    }).overrideModule(RepeatedArrayModule, {
      remove: { providers: [copies] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(RepeatedArrayModule, CONFIG),
    ).overrideModule(RepeatedArrayModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('compares the whole original group when a repeated provider shares an exclusion', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const config = { provide: CONFIG, useValue: 'base' };
    const copies = [{ ...shared }, { ...shared }, config];
    @NgModule({
      providers: [
        [shared, shared, config],
        { provide: MULTI, useValue: 'kept', multi: true },
      ],
    })
    class OriginalGroupModule {}

    TestBed.configureTestingModule({
      imports: [OriginalGroupModule],
    }).overrideModule(OriginalGroupModule, {
      remove: { providers: [copies] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(OriginalGroupModule, null, CONFIG),
    ).overrideModule(OriginalGroupModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('preserves a group that becomes identical to a repeated provider group after exclusion', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [shared, shared],
        [shared, shared, { provide: CONFIG, useValue: 'base' }],
      ],
    })
    class IdenticalGroupModule {}

    TestBed.configureTestingModule({
      imports: [IdenticalGroupModule],
    }).overrideModule(IdenticalGroupModule, {
      remove: { providers: [copies] },
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts(IdenticalGroupModule, null, CONFIG),
    ).overrideModule(IdenticalGroupModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('matches TestBed when removing copies before configuration', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    @NgModule({
      providers: [
        [shared, shared],
        { provide: MULTI, useValue: 'kept', multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class QueuedProviderModule {}

    TestBed.overrideModule(QueuedProviderModule, {
      remove: { providers: [copies] },
    });
    TestBed.configureTestingModule({
      imports: [QueuedProviderModule],
    });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    // View Engine queues the removal until TestBed compiles the module.
    TestBed.overrideModule(QueuedProviderModule, {
      remove: { providers: [copies] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(QueuedProviderModule, CONFIG),
    );

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('keeps providers set after a queued removal', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const group = [shared, shared];
    @NgModule({ providers: [group] })
    class ReplacedProvidersModule {}

    TestBed.overrideModule(ReplacedProvidersModule, {
      remove: { providers: [group] },
    });
    TestBed.overrideModule(ReplacedProvidersModule, {
      set: { providers: [group] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(ReplacedProvidersModule, CONFIG),
    );

    expect(ngMocks.get(MULTI)).toEqual(['shared', 'shared']);
  });

  it('keeps a group added after removing copies of a repeated provider', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    const removed = { provide: CONFIG, useValue: 'base' };
    @NgModule({ providers: [[shared, shared], removed] })
    class AddedProviderModule {}

    TestBed.configureTestingModule({
      imports: [AddedProviderModule],
    })
      .overrideModule(AddedProviderModule, {
        remove: { providers: [copies] },
      })
      .overrideModule(AddedProviderModule, {
        add: { providers: [copies] },
      })
      .overrideModule(AddedProviderModule, {
        remove: { providers: [removed] },
      });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    // Correcting the mocked provider must preserve the order of the earlier changes.
    TestBed.configureTestingModule(
      ngMocks.guts(AddedProviderModule, CONFIG),
    )
      .overrideModule(AddedProviderModule, {
        remove: { providers: [copies] },
      })
      .overrideModule(AddedProviderModule, {
        add: { providers: [copies] },
      })
      .overrideModule(AddedProviderModule, {
        remove: { providers: [removed] },
      });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(() => ngMocks.get(CONFIG)).toThrow();
  });

  it('preserves both removals when no providers are added between them', () => {
    const first = { provide: MULTI, useValue: 'first', multi: true };
    const second = {
      provide: MULTI,
      useValue: 'second',
      multi: true,
    };
    const firstCopies = [{ ...first }, { ...first }];
    const secondCopies = [{ ...second }, { ...second }];
    @NgModule({
      providers: [
        [first, first],
        [second, second],
        { provide: MULTI, useValue: 'kept', multi: true },
        { provide: CONFIG, useValue: 'base' },
      ],
    })
    class ConsecutiveModule {}

    TestBed.configureTestingModule({
      imports: [ConsecutiveModule],
    })
      .overrideModule(ConsecutiveModule, {
        remove: { providers: [firstCopies] },
      })
      .overrideModule(ConsecutiveModule, {
        remove: { providers: [secondCopies] },
      });
    const expected = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    // Both removals apply to the same part of the list.
    TestBed.configureTestingModule(
      ngMocks.guts(ConsecutiveModule, CONFIG),
    )
      .overrideModule(ConsecutiveModule, {
        remove: { providers: [firstCopies] },
      })
      .overrideModule(ConsecutiveModule, {
        remove: { providers: [secondCopies] },
      });

    expect(ngMocks.get(MULTI)).toEqual(expected);
    expect(ngMocks.get(CONFIG)).toBe('');
  });

  it('compares all tokens before reading a factory in the first position', () => {
    const token = new InjectionToken<object>('factory');
    const removed = [
      { provide: token, useValue: {} },
      { provide: CONFIG, useValue: 'removed' },
    ];
    let reads = 0;
    @NgModule({
      providers: [
        removed,
        [
          {
            provide: token,
            get useFactory() {
              reads += 1;
              return () => ({ value: 'real' });
            },
          },
          { provide: MULTI, useValue: 'kept', multi: true },
        ],
      ],
    })
    class SameFirstTokenModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(SameFirstTokenModule, token),
    ).overrideModule(SameFirstTokenModule, {
      remove: { providers: [removed] },
    });

    expect(ngMocks.get(token)).toEqual({});
    expect(ngMocks.get(MULTI)).toEqual(['kept']);
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(reads).toBe(0);
  });

  it('leaves an unrelated mocked factory unread when removing copies', () => {
    const shared = {
      provide: MULTI,
      useValue: 'shared',
      multi: true,
    };
    const copies = [{ ...shared }, { ...shared }];
    const token = new InjectionToken<object>('factory');
    let reads = 0;
    @NgModule({
      providers: [
        [shared, shared],
        [
          {
            provide: token,
            get useFactory() {
              reads += 1;
              return () => ({ value: 'real' });
            },
          },
        ],
        { provide: MULTI, useValue: 'kept', multi: true },
      ],
    })
    class UnrelatedGroupModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(UnrelatedGroupModule, token),
    ).overrideModule(UnrelatedGroupModule, {
      remove: { providers: [copies] },
    });

    expect(ngMocks.get(token)).toEqual({});
    expect(reads).toBe(0);
  });
});
