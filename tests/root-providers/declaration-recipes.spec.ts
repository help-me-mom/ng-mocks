import { DOCUMENT } from '@angular/common';
import {
  Component,
  inject,
  Injectable,
  InjectionToken,
  LOCALE_ID,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let fallbackCalls = 0;
let recipeCalls = 0;

@Injectable({ providedIn: 'root' })
class SharedService {
  public readonly label: string = 'real';
  public constructor() {
    fallbackCalls += 1;
  }
}

const ALIAS = new InjectionToken<SharedService>('shared alias');
const SECOND_ALIAS = new InjectionToken<SharedService>(
  'second shared alias',
);
const FACTORY = new InjectionToken<SharedService>('scoped factory');
const MULTI = new InjectionToken<number[]>('multi values', {
  providedIn: 'root',
  factory: () => [99],
});

@Component({ standalone: true, template: '' })
class ConstructorTarget {
  public constructor(public readonly shared: SharedService) {}
}

@Component({ standalone: true, template: '' })
class FieldTarget {
  public readonly secondAlias = inject(SECOND_ALIAS);
  public readonly alias = inject(ALIAS);
  public readonly factory = inject(FACTORY);
  public readonly shared = inject(SharedService);
}

@Component({ standalone: true, template: '' })
class PlainTarget {
  public readonly shared = inject(SharedService);
  public readonly multi = inject(MULTI);
  public readonly doc = inject(DOCUMENT);
  public readonly locale = inject(LOCALE_ID);
}

@NgModule({
  providers: [
    { provide: MULTI, useValue: 0, multi: true },
    { provide: MULTI, useValue: 2, multi: true },
    {
      provide: SharedService,
      useFactory: () => {
        recipeCalls += 1;
        return { label: 'module' };
      },
    },
  ],
})
class RecipeModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('root-providers:declaration-recipes', () => {
  beforeEach(() => {
    fallbackCalls = 0;
    recipeCalls = 0;
  });
  afterEach(() => {
    ngMocks.globalWipe(SharedService);
    ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS);
  });

  it('uses the kept module factory and multi values with a per-consumer mock', async () => {
    await MockBuilder(RecipeModule).keep(PlainTarget, {
      rootDependencies: 'mock',
    });

    const target =
      TestBed.createComponent(PlainTarget).componentInstance;
    expect(target.shared).toBe(TestBed.inject(SharedService));
    expect(target.shared.label).toBe('module');
    expect(target.multi).toBe(TestBed.inject(MULTI));
    expect(target.multi).toEqual([0, 2]);
    expect(target.doc).toBe(TestBed.inject(DOCUMENT));
    expect(target.locale).toBe(TestBed.inject(LOCALE_ID));
    expect(recipeCalls).toBe(1);
    expect(fallbackCalls).toBe(0);
  });

  it('uses an Angular provider override in the configured declaration', async () => {
    const supplied = { label: 'override' };
    await MockBuilder(ConstructorTarget)
      .keep(PlainTarget, { rootDependencies: 'keep' })
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(SharedService, {
          useValue: supplied,
        }),
      );

    expect(TestBed.inject(SharedService)).toBe(supplied);
    expect(
      TestBed.createComponent(PlainTarget).componentInstance.shared,
    ).toBe(supplied);
    expect(fallbackCalls).toBe(0);
  });

  it('keeps an alias and a factory consistent with their direct field dependency', async () => {
    await MockBuilder(ConstructorTarget)
      .keep(FieldTarget, { rootDependencies: 'keep' })
      .provide({ provide: ALIAS, useExisting: SharedService })
      .provide({ provide: SECOND_ALIAS, useExisting: ALIAS })
      .provide({
        provide: FACTORY,
        deps: [SharedService],
        useFactory: (shared: SharedService) => {
          recipeCalls += 1;
          return shared;
        },
      });

    const target =
      TestBed.createComponent(FieldTarget).componentInstance;
    expect(target.shared.label).toBe('real');
    expect(target.alias).toBe(target.shared);
    expect(target.factory).toBe(target.shared);
    expect(target.secondAlias).toBe(target.shared);
    expect(recipeCalls).toBe(1);
    expect(fallbackCalls).toBe(1);
  });

  it('shares the explicit global service mock when the test requests the service before its consumer', async () => {
    ngMocks.globalMock(SharedService);
    await MockBuilder().keep(PlainTarget, {
      rootDependencies: 'keep',
    });

    const testService = TestBed.inject(SharedService);
    const target =
      TestBed.createComponent(PlainTarget).componentInstance;
    expect(isMockOf(testService, SharedService)).toBe(true);
    expect(target.shared).toBe(testService);
    expect(fallbackCalls).toBe(0);
  });

  it('honors an explicit global service mock under the global root keep', async () => {
    ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
    ngMocks.globalMock(SharedService);
    await MockBuilder(PlainTarget);

    const target =
      TestBed.createComponent(PlainTarget).componentInstance;
    expect(isMockOf(target.shared, SharedService)).toBe(true);
    expect(target.shared).toBe(TestBed.inject(SharedService));
    expect(fallbackCalls).toBe(0);
  });

  it('reuses the automatic root mock when both constructor and test request it', async () => {
    await MockBuilder().keep(ConstructorTarget, {
      rootDependencies: 'mock',
    });

    const target =
      TestBed.createComponent(ConstructorTarget).componentInstance;
    const external = TestBed.inject(SharedService);
    expect(isMockOf(target.shared, SharedService)).toBe(true);
    expect(isMockOf(external, SharedService)).toBe(true);
    expect(target.shared).toBe(external);
    expect(fallbackCalls).toBe(0);
  });

  it('uses the Angular override under a test-wide keep before and after a scoped mock', async () => {
    const supplied = { label: 'override' };
    await MockBuilder(PlainTarget)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(SharedService, {
          useValue: supplied,
        }),
      );
    expect(
      TestBed.createComponent(PlainTarget).componentInstance.shared,
    ).toBe(supplied);

    TestBed.resetTestingModule();
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(PlainTarget, { rootDependencies: 'mock' })
      .beforeCompileComponents(testBed =>
        testBed.overrideProvider(SharedService, {
          useValue: supplied,
        }),
      );
    expect(TestBed.inject(SharedService)).toBe(supplied);
    expect(
      TestBed.createComponent(PlainTarget).componentInstance.shared,
    ).toBe(supplied);
    expect(fallbackCalls).toBe(0);
  });

  it('reuses a global mock resolved before an unconfigured standalone declaration', async () => {
    ngMocks.globalMock(SharedService);
    await MockBuilder().keep(PlainTarget);

    const root = TestBed.inject(SharedService);
    expect(isMockOf(root, SharedService)).toBe(true);
    expect(
      TestBed.createComponent(PlainTarget).componentInstance.shared,
    ).toBe(root);
  });

  it('keeps global mock identity when adding a matching per-declaration keep to a test-wide keep', async () => {
    ngMocks.globalMock(SharedService);
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(PlainTarget);
    const original = TestBed.inject(SharedService);
    expect(
      TestBed.createComponent(PlainTarget).componentInstance.shared,
    ).toBe(original);

    TestBed.resetTestingModule();
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(PlainTarget, { rootDependencies: 'keep' });
    const root = TestBed.inject(SharedService);
    expect(isMockOf(root, SharedService)).toBe(true);
    expect(
      TestBed.createComponent(PlainTarget).componentInstance.shared,
    ).toBe(root);
    expect(fallbackCalls).toBe(0);
  });
});
