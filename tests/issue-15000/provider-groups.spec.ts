import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');
const MULTI = new InjectionToken<string[]>('multi');

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:provider groups', () => {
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
