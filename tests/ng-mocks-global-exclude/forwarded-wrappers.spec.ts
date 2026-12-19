import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@NgModule({})
class FeatureModule {}

@NgModule({})
class SiblingModule {}

const EXCLUDED = new InjectionToken<string>('excluded');
const LABELS = new InjectionToken<string[]>('labels');

describe('ng-mocks-global-exclude:forwarded wrappers', () => {
  afterEach(() => ngMocks.globalWipe(EXCLUDED));

  it('excludes a forwarded token and keeps the remaining providers in order', () => {
    const wrapper = {
      ngModule: FeatureModule,
      providers: [
        { provide: LABELS, multi: true, useValue: 'first' },
        { provide: forwardRef(() => EXCLUDED), useValue: 'excluded' },
        {
          provide: forwardRef(() => LABELS),
          multi: true,
          useValue: 'second',
        },
      ],
    };
    ngMocks.globalExclude(EXCLUDED);
    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(SiblingModule)],
    });

    expect(() => ngMocks.get(EXCLUDED)).toThrow();
    expect(ngMocks.get(LABELS)).toEqual(['first', 'second']);
    expect(wrapper.providers.length).toBe(3);
  });

  it('excludes a forwarded recipe declared after configuration', () => {
    ngMocks.globalExclude(EXCLUDED);
    TestBed.configureTestingModule({
      imports: [
        MockModule(SiblingModule),
        {
          ngModule: FeatureModule,
          providers: [forwardRef(() => recipe)],
        },
      ],
    });
    const recipe = { provide: EXCLUDED, useValue: 'excluded' };

    expect(() => ngMocks.get(EXCLUDED)).toThrow();
  });

  it('respects a local exclusion when adding a wrapper to ngMocks.guts', () => {
    const setup = ngMocks.guts(
      FeatureModule,
      SiblingModule,
      EXCLUDED,
    );
    setup.imports!.push({
      ngModule: FeatureModule,
      providers: [
        { provide: forwardRef(() => EXCLUDED), useValue: 'excluded' },
      ],
    });
    TestBed.configureTestingModule(setup);

    expect(() => ngMocks.get(EXCLUDED)).toThrow();
  });

  it('uses the same forwarded token for discovery and registration', () => {
    let reads = 0;
    const label = new InjectionToken<string>('label');
    const provider = {
      provide: forwardRef(() => {
        reads += 1;
        return label;
      }),
      useValue: 'local',
    };
    ngMocks.globalExclude(EXCLUDED);
    TestBed.configureTestingModule({
      imports: [
        MockModule(SiblingModule),
        { ngModule: FeatureModule, providers: [provider] },
      ],
    });

    expect(reads).toBe(0);
    expect(ngMocks.get(label)).toBe('local');
    expect(reads).toBe(1);
  });
});
