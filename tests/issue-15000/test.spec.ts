import {
  Component,
  forwardRef,
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockModule, ngMocks } from 'ng-mocks';

const FIRST = new InjectionToken<string>('issue-15000-first');
const SECOND = new InjectionToken<string>('issue-15000-second');
const CONFIG = new InjectionToken<string>('issue-15000-config');
const MULTI = new InjectionToken<string[]>('issue-15000-multi');
let factoryCalls: string[] = [];

@Component({
  selector: 'target-15000',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class TargetComponent {
  public constructor(@Inject(CONFIG) public readonly label: string) {}
}

@NgModule({
  declarations: [TargetComponent],
  exports: [TargetComponent],
  providers: [
    { provide: CONFIG, useValue: 'base' },
    { provide: MULTI, multi: true, useValue: 'base' },
  ],
})
class TargetModule {}

@NgModule({})
class InterleavedModule {}

@NgModule({})
class BoundaryModule {}

@NgModule({
  providers: [
    { provide: CONFIG, useValue: 'plain' },
    { provide: MULTI, useValue: 'plain', multi: true },
  ],
})
class PlainModule {}

@NgModule({ imports: [TargetModule] })
class HostModule {}

@NgModule({
  imports: [TargetModule],
  exports: [TargetModule],
  providers: [
    { provide: CONFIG, useValue: 'shell' },
    { provide: MULTI, useValue: 'shell', multi: true },
  ],
})
class ShellModule {}

@Injectable()
class WrappedService {}

@Pipe({
  name: 'wrapped',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class WrappedPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

const wrapped = new WrappedService();
const serviceWrapper = {
  ngModule: BoundaryModule,
  providers: [{ provide: WrappedService, useValue: wrapped }],
};

@NgModule({ providers: serviceWrapper.providers })
class SuppliedModule {}

@NgModule({ imports: [SuppliedModule] })
class ConsumerModule {}

@NgModule({ imports: [BoundaryModule, serviceWrapper] })
class WrappedConsumerModule {}

const firstWrapper = {
  ngModule: TargetModule,
  providers: [
    { provide: CONFIG, useValue: 'first' },
    { provide: MULTI, useValue: 'first', multi: true },
  ],
};
const middleWrapper = {
  ngModule: InterleavedModule,
  providers: [
    { provide: CONFIG, useValue: 'middle' },
    { provide: MULTI, useValue: 'middle', multi: true },
  ],
};
const lastWrapper = {
  ngModule: TargetModule,
  providers: [{ provide: MULTI, useValue: 'last', multi: true }],
};

const expectProviderOrder = () => {
  expect(ngMocks.get(CONFIG)).toBe('middle');
  expect(ngMocks.get(MULTI)).toEqual([
    'base',
    'first',
    'middle',
    'last',
  ]);
};

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000', () => {
  beforeEach(() => {
    factoryCalls = [];
  });

  it('preserves bare import order with a re-export in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [TargetModule, PlainModule, ShellModule],
    });
    expect(ngMocks.get(CONFIG)).toBe('shell');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'plain', 'shell']);
  });

  it('preserves bare import order with a re-export in MockBuilder', async () => {
    await MockBuilder([TargetModule, PlainModule, ShellModule]);
    expect(ngMocks.get(CONFIG)).toBe('shell');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'plain', 'shell']);
  });

  it('keeps a wrapper value when the bare module comes first', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(WrappedService, [BoundaryModule, serviceWrapper]),
    );
    expect(ngMocks.get(WrappedService)).toBe(wrapped);
  });

  it('keeps a declaration when the wrapper also provides its class', () => {
    const supplied = new TargetComponent('supplied');
    const module = ngMocks.guts(TargetComponent, {
      ngModule: BoundaryModule,
      providers: [{ provide: TargetComponent, useValue: supplied }],
    });

    expect(module.declarations).toContain(TargetComponent);
    TestBed.configureTestingModule(module);
    expect(ngMocks.get(TargetComponent)).toBe(supplied);
  });

  it('declares a kept pipe without overriding its wrapper provider', () => {
    const supplied = new WrappedPipe();
    const module = ngMocks.guts(WrappedPipe, {
      ngModule: BoundaryModule,
      providers: [{ provide: WrappedPipe, useValue: supplied }],
    });

    expect(module.declarations).toContain(WrappedPipe);
    TestBed.configureTestingModule(module);
    expect(ngMocks.get(WrappedPipe)).toBe(supplied);
  });

  it('keeps a wrapper value without the bare module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(WrappedService, serviceWrapper),
    );
    expect(ngMocks.get(WrappedService)).toBe(wrapped);
  });

  it('keeps a service value from the wrapped module itself', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(WrappedService, { ngModule: SuppliedModule }),
    );
    expect(ngMocks.get(WrappedService)).toBe(wrapped);
  });

  it('keeps a service value from a nested module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(WrappedService, ConsumerModule),
    );
    expect(ngMocks.get(WrappedService)).toBe(wrapped);
  });

  it('uses the nested wrapper recipe when its bare module was already visited', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([WrappedService, WrappedConsumerModule]),
    );
    expect(ngMocks.get(WrappedService)).toBe(wrapped);
  });

  it('excludes a wrapper provider when the bare module comes first', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        null,
        [BoundaryModule, serviceWrapper],
        WrappedService,
      ),
    );
    expect(() => ngMocks.get(WrappedService)).toThrow();
  });

  it('excludes a wrapper provider without the bare module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, serviceWrapper, WrappedService),
    );
    expect(() => ngMocks.get(WrappedService)).toThrow();
  });

  it('replays the same wrapper after an intervening import in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [TargetModule, InterleavedModule],
        [firstWrapper, middleWrapper, firstWrapper],
      ),
    );

    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'first',
      'middle',
      'first',
    ]);
  });

  it('keeps interleaved providers in the requested order in MockBuilder', async () => {
    await MockBuilder([
      firstWrapper,
      middleWrapper,
      lastWrapper,
    ]).keep(PlainModule, { dependency: true });
    expectProviderOrder();
  });

  it('distinguishes wrapper order when the same modules are cached', async () => {
    MockBuilder([middleWrapper, firstWrapper, lastWrapper]).build();
    await MockBuilder([firstWrapper, middleWrapper, lastWrapper]);
    expectProviderOrder();
  });

  it('keeps interleaved providers in order next to an unrelated mock', () => {
    TestBed.configureTestingModule({
      imports: [
        firstWrapper,
        middleWrapper,
        lastWrapper,
        MockModule(BoundaryModule),
      ],
    });
    expectProviderOrder();
  });

  it('keeps repeated wrapper providers next to repeated bare imports', () => {
    TestBed.configureTestingModule({
      imports: [
        TargetModule,
        TargetModule,
        firstWrapper,
        firstWrapper,
        MockModule(BoundaryModule),
      ],
    });

    // Angular loads the module once. Each wrapper contributes its providers.
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'first']);
  });

  it('uses the position of a real module that supersedes a mock', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(PlainModule), TargetModule, PlainModule],
    });
    expect(ngMocks.get(CONFIG)).toBe('plain');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'plain']);
  });

  it('drops earlier wrappers after the module changes mode twice', () => {
    TestBed.configureTestingModule({
      imports: [
        firstWrapper,
        MockModule(TargetModule),
        PlainModule,
        lastWrapper,
      ],
    });
    expect(ngMocks.get(MULTI)).toEqual(['plain', 'base', 'last']);
  });

  it('resolves bare modules in place before processing wrapper providers', async () => {
    await MockBuilder([
      PlainModule,
      firstWrapper,
      middleWrapper,
      lastWrapper,
    ]);
    expect(ngMocks.get(MULTI)).toEqual([
      'plain',
      'base',
      'first',
      'middle',
      'last',
    ]);
    expect(ngMocks.get(CONFIG)).toBe('middle');
  });

  it('keeps the first bare occurrence of a later configured module', async () => {
    await MockBuilder([
      TargetModule,
      PlainModule,
      middleWrapper,
      lastWrapper,
    ]);
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'plain',
      'middle',
      'last',
    ]);
  });

  it('does not move the first wrapper when the bare module is repeated last', async () => {
    await MockBuilder([firstWrapper, middleWrapper, TargetModule]);
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
    expect(ngMocks.get(CONFIG)).toBe('middle');
  });

  it('preserves wrapper positions across forward references in mixed TestBed', () => {
    TestBed.configureTestingModule({
      imports: [
        forwardRef(() => firstWrapper),
        middleWrapper,
        lastWrapper,
        MockModule(BoundaryModule),
      ],
    });
    expectProviderOrder();
  });

  it('does not insert an inferred bare import before an explicit wrapper', () => {
    TestBed.configureTestingModule({
      imports: [
        HostModule,
        firstWrapper,
        middleWrapper,
        MockModule(BoundaryModule),
      ],
    });
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
    expect(ngMocks.get(CONFIG)).toBe('middle');
  });

  for (const useGuts of [false, true]) {
    describe(
      useGuts ? 'kept guts imports' : 'real Angular imports',
      () => {
        it('preserves separate tokens, overrides and ordered multi providers', async () => {
          const first = {
            ngModule: TargetModule,
            providers: [
              { provide: FIRST, useValue: 'first' },
              { provide: CONFIG, useValue: 'first' },
              {
                provide: MULTI,
                multi: true,
                useFactory: () => {
                  factoryCalls.push('first');

                  return 'first';
                },
              },
            ],
          };
          const middle = {
            ngModule: InterleavedModule,
            providers: [
              { provide: CONFIG, useValue: 'middle' },
              {
                provide: MULTI,
                multi: true,
                useFactory: () => {
                  factoryCalls.push('middle');

                  return 'middle';
                },
              },
            ],
          };
          const last = {
            ngModule: TargetModule,
            providers: [
              { provide: SECOND, useValue: 'second' },
              { provide: CONFIG, useValue: 'second' },
              {
                provide: MULTI,
                multi: true,
                useFactory: () => {
                  factoryCalls.push('second');

                  return 'second';
                },
              },
            ],
          };
          const imports = [first, middle, last];
          const firstProviders = first.providers;
          const lastProviders = last.providers;
          const recipes = imports.map(value => [...value.providers]);
          const metadata = useGuts
            ? ngMocks.guts([TargetModule, InterleavedModule], imports)
            : { imports };
          // TestBed can replace wrapper provider arrays when applying its own overrides.
          expect(first.providers).toBe(firstProviders);
          expect(last.providers).toBe(lastProviders);
          expect(imports.map(value => value.providers)).toEqual(
            recipes,
          );
          expect(factoryCalls).toEqual([]);
          await TestBed.configureTestingModule(
            metadata,
          ).compileComponents();

          expect(factoryCalls).toEqual([]);
          // View Engine creates module providers eagerly on the first TestBed use.
          const values = ngMocks.get(MULTI);
          expect(values).toEqual([
            'base',
            'first',
            'middle',
            'second',
          ]);
          expect(factoryCalls).toEqual(['first', 'middle', 'second']);
          const fixture = TestBed.createComponent(TargetComponent);
          fixture.detectChanges();
          expect(
            isMockOf(fixture.componentInstance, TargetComponent),
          ).toBe(false);
          expect(fixture.componentInstance.label).toBe('second');
          expect(ngMocks.formatText(fixture)).toBe('second');
          expect(ngMocks.get(FIRST)).toBe('first');
          expect(ngMocks.get(SECOND)).toBe('second');
          expect(ngMocks.get(CONFIG)).toBe('second');
          expect(factoryCalls).toEqual(['first', 'middle', 'second']);
          expect(ngMocks.get(MULTI)).toBe(values);
          expect(factoryCalls).toEqual(['first', 'middle', 'second']);
          expect(imports.map(value => value.providers)).toEqual(
            recipes,
          );
        });
      },
    );
  }

  for (const bareFirst of [false, true]) {
    it(`keeps wrapper providers with the bare module ${bareFirst ? 'first' : 'last'}`, async () => {
      const wrapper = {
        ngModule: TargetModule,
        providers: [
          { provide: FIRST, useValue: 'configured' },
          { provide: CONFIG, useValue: 'configured' },
          { provide: MULTI, multi: true, useValue: 'configured' },
        ],
      };
      const imports = bareFirst
        ? [TargetModule, wrapper]
        : [wrapper, TargetModule];
      await TestBed.configureTestingModule(
        ngMocks.guts(TargetModule, imports),
      ).compileComponents();

      const fixture = TestBed.createComponent(TargetComponent);
      fixture.detectChanges();
      expect(
        isMockOf(fixture.componentInstance, TargetComponent),
      ).toBe(false);
      expect(fixture.componentInstance.label).toBe('configured');
      expect(ngMocks.formatText(fixture)).toBe('configured');
      expect(ngMocks.get(FIRST)).toBe('configured');
      expect(ngMocks.get(MULTI)).toEqual(['base', 'configured']);
    });
  }
});
