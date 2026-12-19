import {
  Component,
  forwardRef,
  Inject,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@NgModule({})
class TargetModule {}

@NgModule({})
class FeatureModule {}

const LABEL = new InjectionToken<string>('label', {
  factory: () => 'original',
  providedIn: TargetModule,
});

const LABELS = new InjectionToken<string[]>('labels', {
  factory: () => [],
  providedIn: 'root',
});

@Component({
  selector: 'target-module-label',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class TargetComponent {
  public constructor(@Inject(LABEL) public label: string) {}
}

@NgModule({
  providers: [{ provide: LABELS, multi: true, useValue: 'feature' }],
})
class ListModule {}

@NgModule({ imports: [ListModule] })
class ParentModule {}

@NgModule({ imports: [TargetModule] })
class OwnerModule {}

@NgModule({
  providers: [{ provide: LABELS, multi: true, useValue: 'other' }],
})
class OtherListModule {}

describe('ng-mocks-global-mock:module token', () => {
  afterEach(() => {
    ngMocks.globalWipe(FeatureModule);
    ngMocks.globalWipe(LABEL);
    ngMocks.globalWipe(LABELS);
  });

  it('retains the imports of a reusable TestBed configuration', () => {
    class Setup {
      public get imports() {
        return [ListModule];
      }
    }

    const setup = new Setup();
    TestBed.configureTestingModule(setup);
    expect(ngMocks.get(LABELS)).toEqual(['feature']);
    TestBed.resetTestingModule();

    ngMocks.globalMock(LABEL);
    TestBed.configureTestingModule(setup);
    expect(ngMocks.get(LABELS)).toEqual(['feature']);
    expect('providers' in setup).toBe(false);
  });

  it('keeps wrapper providers registered before the global mock', () => {
    ngMocks.globalKeep(FeatureModule);
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: FeatureModule,
          providers: [
            { provide: LABELS, multi: true, useValue: 'feature' },
          ],
        },
      ],
    });
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({});

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('keeps a forwarded token registered before the global mock', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: forwardRef(() => LABELS), useValue: ['earlier'] },
      ],
    });
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({});

    expect(ngMocks.get(LABELS)).toEqual(['earlier']);
  });

  it('keeps a whole multi recipe forwarded before the global mock', () => {
    TestBed.configureTestingModule({
      providers: [
        forwardRef(() => ({
          provide: LABELS,
          multi: true,
          useValue: 'earlier',
        })),
      ],
    });
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({});

    expect(ngMocks.get(LABELS)).toEqual(['earlier']);
  });

  it('respects a module appended to the builder imports', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder().build();
    metadata.imports!.push(ListModule);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('respects wrapper providers appended to the builder imports', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder().build();
    metadata.imports!.push({
      ngModule: FeatureModule,
      providers: [
        { provide: LABELS, multi: true, useValue: 'wrapper' },
      ],
    });
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(LABELS)).toEqual(['wrapper']);
  });

  it('respects a forwarded multi provider appended to the builder providers', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder().build();
    metadata.providers!.push(
      forwardRef(() => ({
        provide: LABELS,
        multi: true,
        useValue: 'added',
      })),
    );
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(LABELS)).toEqual(['added']);
  });

  it('resolves a forwarded provider only when compiling the active setup', () => {
    ngMocks.globalMock(LABELS);
    let reads = 0;
    const config = MockBuilder().build();
    config.providers!.push(
      forwardRef(() => {
        reads += 1;
        return {
          provide: LABELS,
          multi: true,
          useValue: 'discarded',
        };
      }),
    );
    TestBed.configureTestingModule(config);
    TestBed.configureTestingModule({
      providers: [
        forwardRef(() => ({ provide: LABEL, useValue: 'discarded' })),
      ],
    });
    expect(reads).toBe(0);

    TestBed.resetTestingModule();
    ngMocks.defaultMock(LABELS, () => ['active']);
    TestBed.configureTestingModule({});
    expect(ngMocks.get(LABELS)).toEqual(['active']);
    expect(reads).toBe(0);
  });

  it('waits for the token declaration in a native TestBed configuration', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      providers: [
        { provide: forwardRef(() => token), useValue: 'local' },
      ],
    });
    const token = new InjectionToken<string>('late');
    expect(ngMocks.get(token)).toBe('local');
  });

  it('waits for a forwarded wrapper token in a native TestBed configuration', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: FeatureModule,
          providers: [
            { provide: forwardRef(() => token), useValue: 'local' },
          ],
        },
      ],
    });
    const token = new InjectionToken<string>('late');
    expect(ngMocks.get(token)).toBe('local');
  });

  it('waits for a forwarded token in a real wrapper beside a mocked module', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [
        MockModule(TargetModule),
        {
          ngModule: FeatureModule,
          providers: [
            { provide: forwardRef(() => token), useValue: 'local' },
          ],
        },
      ],
    });
    const token = new InjectionToken<string>('late');
    expect(ngMocks.get(token)).toBe('local');
  });

  it('keeps direct wrapper providers beside a mocked module', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [
        MockModule(TargetModule),
        {
          ngModule: FeatureModule,
          providers: [
            { provide: LABELS, multi: true, useValue: 'local' },
            { provide: LABEL, useValue: 'unchanged' },
          ],
        },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['local']);
    expect(ngMocks.get(LABEL)).toBe('unchanged');
  });

  it('waits for a forwarded recipe in a real wrapper beside a mocked module', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [
        MockModule(TargetModule),
        {
          ngModule: FeatureModule,
          providers: [
            forwardRef(() => recipe),
            { provide: LABEL, useValue: 'unchanged' },
          ],
        },
      ],
    });
    const recipe = {
      provide: LABELS,
      multi: true,
      useValue: 'local',
    };
    expect(ngMocks.get(LABELS)).toEqual(['local']);
    expect(ngMocks.get(LABEL)).toBe('unchanged');
  });

  it('waits for the full wrapper recipe before applying the global fallback', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: FeatureModule,
          providers: [forwardRef(() => recipe)],
        },
      ],
    });
    const recipe = {
      provide: LABELS,
      multi: true,
      useValue: 'local',
    };
    expect(ngMocks.get(LABELS)).toEqual(['local']);
  });

  it('respects a forwarded wrapper added after a global fallback', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({});
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: FeatureModule,
          providers: [
            {
              provide: forwardRef(() => LABELS),
              multi: true,
              useValue: 'local',
            },
          ],
        },
      ],
    });
    expect(ngMocks.get(LABELS)).toEqual(['local']);
  });

  it('respects a module re-exported by a TestBed override', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({ imports: [FeatureModule] });
    TestBed.overrideModule(FeatureModule, {
      add: { exports: [ListModule] },
    });

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('respects a module provider imported by a later setup', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({});
    TestBed.configureTestingModule({ imports: [ListModule] });

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('respects a module imported through an override', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({ imports: [FeatureModule] });
    TestBed.overrideModule(FeatureModule, {
      add: { imports: [ListModule] },
    });

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('uses the global mock after the builder removes the module provider', async () => {
    ngMocks.globalMock(LABELS);
    ngMocks.defaultMock(LABELS, () => ['mock']);
    await MockBuilder(ListModule).beforeCompileComponents(bed =>
      bed.overrideModule(ListModule, { set: { providers: [] } }),
    );

    expect(ngMocks.get(LABELS)).toEqual(['mock']);
  });

  it('uses the root fallback when the original module provider is removed', () => {
    ngMocks.globalMock(LABELS);
    ngMocks.defaultMock(LABELS, () => ['mock']);
    TestBed.configureTestingModule({ imports: [ListModule] });
    TestBed.overrideModule(ListModule, { set: { providers: [] } });

    expect(ngMocks.get(LABELS)).toEqual(['mock']);
  });

  it('keeps the other module provider after a removal', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [ListModule, OtherListModule],
    });
    TestBed.overrideModule(ListModule, { set: { providers: [] } });

    expect(ngMocks.get(LABELS)).toEqual(['other']);
  });

  it('restores the mock when the only import of the provider is removed', () => {
    ngMocks.globalMock(LABELS);
    ngMocks.defaultMock(LABELS, () => ['mock']);
    TestBed.configureTestingModule({ imports: [ParentModule] });
    TestBed.overrideModule(ParentModule, { set: { imports: [] } });

    expect(ngMocks.get(LABELS)).toEqual(['mock']);
  });

  it('keeps a directly imported provider after removing a nested import', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      imports: [ParentModule, ListModule],
    });
    TestBed.overrideModule(ParentModule, { set: { imports: [] } });

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('respects a wrapper imported through an override', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({ imports: [TargetModule] });
    TestBed.overrideModule(TargetModule, {
      add: {
        imports: [
          {
            ngModule: FeatureModule,
            providers: [
              { provide: LABELS, multi: true, useValue: 'wrapper' },
            ],
          },
        ],
      },
    });

    expect(ngMocks.get(LABELS)).toEqual(['wrapper']);
  });

  it('respects an explicit override of a module-scoped token', () => {
    ngMocks.globalMock(LABEL);
    TestBed.overrideProvider(LABEL, { useValue: 'local' });
    TestBed.configureTestingModule({ imports: [TargetModule] });

    expect(ngMocks.get(LABEL)).toBe('local');
  });

  it('keeps the global mock when the owning module is mocked', async () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    await MockBuilder(TargetComponent).mock(TargetModule);

    expect(ngMocks.formatText(MockRender(TargetComponent))).toBe(
      'mock',
    );
  });

  it('respects an explicit keep for a globally mocked module token', async () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    await MockBuilder(TargetModule).keep(LABEL);

    expect(ngMocks.get(LABEL)).toBe('original');
  });

  it('respects a multi provider added to an imported module', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({ imports: [FeatureModule] });
    TestBed.overrideModule(FeatureModule, {
      add: {
        providers: [
          { provide: LABELS, multi: true, useValue: 'feature' },
        ],
      },
    });

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('keeps the root mock when the overridden module is unused', () => {
    ngMocks.globalMock(LABELS);
    ngMocks.defaultMock(LABELS, () => ['mock']);
    TestBed.configureTestingModule({ imports: [TargetModule] });
    TestBed.overrideModule(FeatureModule, {
      add: {
        providers: [
          { provide: LABELS, multi: true, useValue: 'feature' },
        ],
      },
    });

    expect(ngMocks.get(LABELS)).toEqual(['mock']);
  });

  it('respects the module provider when the override precedes configuration', () => {
    ngMocks.globalMock(LABELS);
    TestBed.overrideModule(FeatureModule, {
      set: {
        providers: [
          { provide: LABELS, multi: true, useValue: 'feature' },
        ],
      },
    });
    TestBed.configureTestingModule({ imports: [FeatureModule] });

    expect(ngMocks.get(LABELS)).toEqual(['feature']);
  });

  it('restores the default if the added provider is removed', () => {
    ngMocks.globalMock(LABELS);
    ngMocks.defaultMock(LABELS, () => ['mock']);
    // Older TestBed versions stringify provider metadata when removing it.
    // Avoid serializing the root token's circular injectable definition.
    const provider = {
      provide: forwardRef(() => LABELS),
      multi: true,
      useValue: 'feature',
    };
    TestBed.configureTestingModule({ imports: [FeatureModule] });
    TestBed.overrideModule(FeatureModule, {
      add: { providers: [provider] },
    });
    TestBed.overrideModule(FeatureModule, {
      remove: { providers: [provider] },
    });

    expect(ngMocks.get(LABELS)).toEqual(['mock']);
  });

  it('respects a wrapper provider imported by a later setup', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({});
    TestBed.configureTestingModule({
      imports: [
        {
          ngModule: FeatureModule,
          providers: [
            { provide: LABELS, multi: true, useValue: 'wrapper' },
          ],
        },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['wrapper']);
  });

  it('resets the module token override with the testing module', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({ imports: [TargetModule] });
    expect(ngMocks.get(LABEL)).toBe('mock');

    TestBed.resetTestingModule();
    ngMocks.globalWipe(LABEL);
    TestBed.configureTestingModule({ imports: [TargetModule] });
    expect(ngMocks.get(LABEL)).toBe('original');
  });

  it('activates the global mock when an override imports the owning module', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({ imports: [FeatureModule] });
    TestBed.overrideModule(FeatureModule, {
      add: { imports: [TargetModule] },
    });

    expect(ngMocks.get(LABEL)).toBe('mock');
  });

  it('removes the global mock when an override removes the owning module', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    TestBed.overrideModule(OwnerModule, { set: { imports: [] } });

    expect(ngMocks.get(Injector).get(LABEL, 'missing')).toBe(
      'missing',
    );
  });

  it('lets Angular override a provider on a remapped import', () => {
    const wrapper = {
      ngModule: FeatureModule,
      providers: [{ provide: LABEL, useValue: 'feature' }],
    };
    TestBed.configureTestingModule({
      imports: [TargetModule, MockModule(FeatureModule)],
    });
    TestBed.overrideModule(TargetModule, {
      set: { imports: [wrapper] },
    });
    TestBed.overrideProvider(LABEL, { useValue: 'local' });

    expect(ngMocks.get(LABEL)).toBe('local');
    expect(wrapper.providers[0].useValue).toBe('feature');
  });
});
