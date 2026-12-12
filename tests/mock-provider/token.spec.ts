import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockInstance,
  MockProvider,
  MockProviders,
  ngMocks,
} from 'ng-mocks';

const FLAG = new InjectionToken<boolean>('flag');
const LABEL = new InjectionToken<string>('label');
const OPTIONS = new InjectionToken<{ name: string }>('options');

describe('MockProvider:token', () => {
  afterEach(() => {
    ngMocks.defaultMock(FLAG);
    ngMocks.defaultMock(LABEL);
    ngMocks.defaultMock(OPTIONS);
    ngMocks.defaultMock('mock-provider-label');
  });

  it('preserves an explicit undefined useValue', () => {
    const provider = MockProvider(LABEL, undefined, 'useValue');
    TestBed.configureTestingModule({ providers: [provider] });

    expect(provider.useValue).toBeUndefined();
    expect(ngMocks.get(LABEL)).toBeUndefined();
  });

  it('retains the default when no override is given', () => {
    ngMocks.defaultMock(FLAG, () => true);
    TestBed.configureTestingModule({
      providers: [MockProvider(FLAG)],
    });

    expect(ngMocks.get(FLAG)).toBe(true);
  });

  it('overrides a registered default with an explicit undefined', () => {
    ngMocks.defaultMock(FLAG, () => true);
    TestBed.configureTestingModule({
      providers: [MockProvider(FLAG, undefined)],
    });

    expect(ngMocks.get(FLAG)).toBeUndefined();
  });

  it('uses the registered default when MockProviders omits overrides', () => {
    ngMocks.defaultMock(FLAG, () => true);
    TestBed.configureTestingModule({
      providers: MockProviders(FLAG),
    });

    expect(ngMocks.get(FLAG)).toBe(true);
  });

  it('distinguishes explicit undefined from a generated service mock', () => {
    class Service {}
    TestBed.configureTestingModule({
      providers: [MockProvider(Service, undefined)],
    });

    expect(ngMocks.get(Service)).toBeUndefined();
  });

  it('replaces a true default with false', () => {
    ngMocks.defaultMock(FLAG, () => true);
    TestBed.configureTestingModule({
      providers: [MockProvider(FLAG, false)],
    });

    expect(ngMocks.get(FLAG)).toBe(false);
  });

  it('replaces a string default', () => {
    ngMocks.defaultMock(LABEL, () => 'global');
    TestBed.configureTestingModule({
      providers: [MockProvider(LABEL, 'local')],
    });

    expect(ngMocks.get(LABEL)).toBe('local');
  });

  it('also replaces defaults for string tokens', () => {
    ngMocks.defaultMock('mock-provider-label', () => 'global');
    TestBed.configureTestingModule({
      providers: [MockProvider('mock-provider-label', 'local')],
    });

    expect(ngMocks.get('mock-provider-label')).toBe('local');
  });

  it('returns the supplied value without modifying the shared default', () => {
    const original = { name: 'original' };
    const supplied = { name: 'local' };
    ngMocks.defaultMock(OPTIONS, () => original);
    TestBed.configureTestingModule({
      providers: [MockProvider(OPTIONS, supplied)],
    });

    expect(ngMocks.get(OPTIONS)).toBe(supplied);
    expect(original.name).toBe('original');
  });
});

describe('MockProvider:instance customizations', () => {
  class Service {
    public read(): string {
      return 'real';
    }
  }

  MockInstance.scope();

  it('applies member stubs to a generated class mock', () => {
    MockInstance(Service, 'read', () => 'custom');
    TestBed.configureTestingModule({
      providers: [MockProvider(Service)],
    });

    expect(ngMocks.get(Service).read()).toBe('custom');
  });

  it('skips member stubs when the class is explicitly undefined', () => {
    MockInstance(Service, 'read', () => 'custom');
    TestBed.configureTestingModule({
      providers: [MockProvider(Service, undefined)],
    });

    expect(ngMocks.get(Service)).toBeUndefined();
  });

  it('still passes an undefined token value to its callback', () => {
    MockInstance(LABEL, value => {
      expect(value).toBeUndefined();

      return 'custom';
    });
    TestBed.configureTestingModule({
      providers: [MockProvider(LABEL, undefined)],
    });

    expect(ngMocks.get(LABEL)).toBe('custom');
  });
});
