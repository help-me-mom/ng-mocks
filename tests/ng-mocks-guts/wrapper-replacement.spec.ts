import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const ORIGINAL = new InjectionToken<string>('original');
const REPLACEMENT = new InjectionToken<string>('replacement');
const CONFIG = new InjectionToken<string>('config');

@NgModule({ providers: [{ provide: ORIGINAL, useValue: 'real' }] })
class OriginalModule {}

@NgModule({
  providers: [{ provide: REPLACEMENT, useValue: 'replacement' }],
})
class ReplacementModule {}

@NgModule({ imports: [OriginalModule] })
class ParentModule {}

@NgModule({
  imports: [
    {
      ngModule: OriginalModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    },
  ],
})
class ConfiguredParentModule {}

@NgModule({
  imports: [
    {
      ngModule: OriginalModule,
      providers: [
        { provide: ORIGINAL, useValue: 'override' },
        { provide: CONFIG, useValue: 'configured' },
      ],
    },
  ],
})
class ParentWithOverrideModule {}

describe('ng-mocks-guts:wrapper replacement', () => {
  beforeEach(() => {
    ngMocks.globalReplace(OriginalModule, ReplacementModule);
  });
  afterEach(() => {
    ngMocks.globalWipe(OriginalModule);
    ngMocks.globalWipe(ORIGINAL);
    ngMocks.globalWipe(CONFIG);
  });

  it('replaces a bare module imported by the parent', () => {
    TestBed.configureTestingModule(ngMocks.guts(null, ParentModule));

    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
  });

  it('replaces the imported module and keeps the wrapper provider', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, ConfiguredParentModule),
    );

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
  });

  it('uses the configured mock for the wrapper provider independently of the replacement', () => {
    ngMocks.globalMock(CONFIG);
    ngMocks.defaultMock(CONFIG, () => 'mock');
    TestBed.configureTestingModule(
      ngMocks.guts(null, ConfiguredParentModule),
    );

    expect(ngMocks.get(CONFIG)).toBe('mock');
    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
  });

  it('uses the original module when the request keeps it', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([OriginalModule, CONFIG], ConfiguredParentModule),
    );

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });

  it('excludes a module provider while keeping the wrapper token and module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [OriginalModule, CONFIG],
        ConfiguredParentModule,
        ORIGINAL,
      ),
    );

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });

  it('excludes the same provider from a nested wrapper and its kept module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [OriginalModule, CONFIG],
        ParentWithOverrideModule,
        ORIGINAL,
      ),
    );

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });

  it('retains a shared exclusion when only the nested imports are copied', () => {
    const metadata = ngMocks.guts(
      [OriginalModule, CONFIG],
      ParentWithOverrideModule,
      ORIGINAL,
    );
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });

  it('retains a module exclusion when only the direct wrapper is copied', () => {
    const wrapper = { ngModule: OriginalModule };
    const metadata = ngMocks.guts(OriginalModule, wrapper, ORIGINAL);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    expect(() => ngMocks.get(ORIGINAL)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [wrapper] });
    expect(ngMocks.get(ORIGINAL)).toBe('real');
  });

  it('retains a shared exclusion when only the direct imports are copied', () => {
    const wrapper = {
      ngModule: OriginalModule,
      providers: [
        { provide: ORIGINAL, useValue: 'override' },
        { provide: CONFIG, useValue: 'configured' },
      ],
    };
    const metadata = ngMocks.guts(
      [OriginalModule, CONFIG],
      wrapper,
      ORIGINAL,
    );
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(() => ngMocks.get(ORIGINAL)).toThrow();
    expect(wrapper.providers.length).toBe(2);
  });

  it('retains an explicit token mock on copied imports without tagging the original wrapper', () => {
    const wrapper = {
      ngModule: OriginalModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    const metadata = ngMocks.guts(OriginalModule, [wrapper, CONFIG]);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(ngMocks.get(ORIGINAL)).toBe('real');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [wrapper] });
    expect(ngMocks.get(CONFIG)).toBe('configured');
  });

  it('mocks a module provider globally while keeping the wrapper token and module', () => {
    ngMocks.globalMock(ORIGINAL);
    ngMocks.defaultMock(ORIGINAL, () => 'mock');
    TestBed.configureTestingModule(
      ngMocks.guts([OriginalModule, CONFIG], ConfiguredParentModule),
    );

    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(ORIGINAL)).toBe('mock');
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });

  it('applies the global mock in a kept module when only the direct imports are copied', () => {
    ngMocks.globalMock(ORIGINAL);
    ngMocks.defaultMock(ORIGINAL, () => 'mock');
    const wrapper = {
      ngModule: OriginalModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    const metadata = ngMocks.guts([OriginalModule, CONFIG], wrapper);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });

    expect(ngMocks.get(ORIGINAL)).toBe('mock');
    expect(ngMocks.get(CONFIG)).toBe('configured');
  });

  it('applies the global exclusion when only the kept wrapper is copied', () => {
    ngMocks.globalExclude(ORIGINAL);
    const metadata = ngMocks.guts(OriginalModule, {
      ngModule: OriginalModule,
    });
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });

    expect(() => ngMocks.get(ORIGINAL)).toThrow();
  });

  it('mocks an explicit wrapper token while keeping its module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(OriginalModule, [ConfiguredParentModule, CONFIG]),
    );

    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });

  it('mocks a provider of a direct wrapper while keeping its module', () => {
    const wrapper = {
      ngModule: OriginalModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    TestBed.configureTestingModule(
      ngMocks.guts(OriginalModule, [wrapper, CONFIG]),
    );

    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(ngMocks.get(CONFIG)).toBe('');
    expect(wrapper.providers[0].useValue).toBe('configured');
  });

  it('retains the wrapper recipe without an explicit token choice', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(OriginalModule, ConfiguredParentModule),
    );

    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(ngMocks.get(CONFIG)).toBe('configured');
  });

  it('uses the global token mock in a direct wrapper of a kept module', () => {
    const wrapper = {
      ngModule: OriginalModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    ngMocks.globalMock(CONFIG);
    ngMocks.defaultMock(CONFIG, () => 'mock');
    TestBed.configureTestingModule(
      ngMocks.guts(OriginalModule, wrapper),
    );

    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(ngMocks.get(CONFIG)).toBe('mock');
    expect(wrapper.providers[0].useValue).toBe('configured');
  });

  it('keeps the original wrapper value when a local keep overrides the global mock', () => {
    const wrapper = {
      ngModule: OriginalModule,
      providers: [{ provide: CONFIG, useValue: 'configured' }],
    };
    ngMocks.globalMock(CONFIG);
    ngMocks.defaultMock(CONFIG, () => 'mock');
    TestBed.configureTestingModule(
      ngMocks.guts([OriginalModule, CONFIG], wrapper),
    );

    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(ngMocks.get(CONFIG)).toBe('configured');
  });

  it('applies the global wrapper token mock while keeping its module', () => {
    ngMocks.globalMock(CONFIG);
    ngMocks.defaultMock(CONFIG, () => 'mock');
    TestBed.configureTestingModule(
      ngMocks.guts(OriginalModule, ConfiguredParentModule),
    );

    expect(ngMocks.get(ORIGINAL)).toBe('real');
    expect(ngMocks.get(CONFIG)).toBe('mock');
    expect(() => ngMocks.get(REPLACEMENT)).toThrow();
  });
});
