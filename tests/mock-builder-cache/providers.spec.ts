import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const FIRST = new InjectionToken<string>('FIRST');
const SECOND = new InjectionToken<string>('SECOND');
const TARGET = new InjectionToken<string | boolean>('TARGET');

@NgModule({})
class TargetModule {}

@Injectable()
class TargetService {
  public value = 'original';
}

describe('MockBuilder:cache providers', () => {
  afterEach(ngMocks.reset);

  describe('token defaults', () => {
    beforeEach(() => ngMocks.defaultMock(TARGET, () => true));
    afterEach(() => ngMocks.defaultMock(TARGET));

    it('keeps the registered default when the value is omitted', async () => {
      await MockBuilder().mock(TARGET);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('keeps the registered default when the token is its own mock', async () => {
      await MockBuilder().mock(TARGET, TARGET);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('keeps automatic defaults in the mock list', async () => {
      await MockBuilder(null, TARGET);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('discards a cached default for an explicit undefined', async () => {
      MockBuilder().mock(TARGET).build();
      await MockBuilder().mock(TARGET, undefined);
      expect(ngMocks.get(TARGET)).toBeUndefined();
    });

    it('allows explicit undefined with configuration', async () => {
      await MockBuilder().mock(TARGET, undefined, { export: true });
      expect(ngMocks.get(TARGET)).toBeUndefined();
    });
  });

  it('removes a provided token excluded through the same forward reference', async () => {
    const ref = forwardRef(() => TARGET);
    await MockBuilder()
      .provide({ provide: ref, useValue: 'removed' })
      .exclude(ref);
    expect(() => ngMocks.get(TARGET)).toThrow();
  });

  it('preserves multi providers wrapped in forward references', async () => {
    const token = new InjectionToken<string[]>('multi');
    await MockBuilder().provide([
      forwardRef(() => ({
        provide: token,
        multi: true,
        useValue: 'first',
      })),
      forwardRef(() => ({
        provide: token,
        multi: true,
        useValue: 'last',
      })),
    ]);
    expect(ngMocks.get(token)).toEqual(['first', 'last']);
  });

  it('mocks a forward-referenced token like a direct token', async () => {
    await MockBuilder(null, [FIRST, forwardRef(() => SECOND)]);
    expect(ngMocks.get(FIRST)).toBeUndefined();
    expect(ngMocks.get(SECOND)).toBeUndefined();
  });

  it('uses changed dependencies with the same factory', () => {
    const useFactory = (value: string) => value;
    MockBuilder()
      .provide({ provide: FIRST, useValue: 'first' })
      .provide({ provide: SECOND, useValue: 'second' })
      .provide({ provide: TARGET, useFactory, deps: [FIRST] })
      .build();

    const module = MockBuilder()
      .provide({ provide: FIRST, useValue: 'first' })
      .provide({ provide: SECOND, useValue: 'second' })
      .provide({ provide: TARGET, useFactory, deps: [SECOND] })
      .build();
    TestBed.configureTestingModule(module);

    expect(ngMocks.get(TARGET)).toBe('second');
    expect(ngMocks.get(FIRST)).toBe('first');
    expect(ngMocks.get(SECOND)).toBe('second');
  });

  it('uses a changed token in ModuleWithProviders', () => {
    MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: FIRST, useValue: 'value' }],
      })
      .build();

    const module = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: SECOND, useValue: 'value' }],
      })
      .build();
    TestBed.configureTestingModule(module);

    expect(ngMocks.get(SECOND)).toBe('value');
    expect(() => ngMocks.get(FIRST)).toThrow();
  });

  it('uses a changed precise flag with the same mock object', () => {
    const mock = { value: 'mock' };
    MockBuilder()
      .mock(TargetService, mock, { precise: false })
      .build();

    const module = MockBuilder()
      .mock(TargetService, mock, { precise: true })
      .build();
    TestBed.configureTestingModule(module);

    expect(ngMocks.get(TargetService)).toBe(mock);
    expect(mock.value).toBe('mock');
  });

  it('reuses equal falsy provider recipes', () => {
    const first = MockBuilder()
      .provide({ provide: TARGET, useValue: false })
      .build();
    const second = MockBuilder()
      .provide({ provide: TARGET, useValue: false })
      .build();
    TestBed.configureTestingModule(second);

    expect(second.providers![0]).toBe(first.providers![0]);
    expect(ngMocks.get(TARGET)).toBe(false);
  });

  it('updates dependency when reusing an options object', async () => {
    const options = { dependency: true };
    const builder = MockBuilder().keep(TargetService, options);
    builder.build();
    options.dependency = false;
    await builder;
    expect(ngMocks.get(TargetService).value).toBe('original');
  });

  it('keeps the dependency when supplied fresh options', async () => {
    await MockBuilder().keep(TargetService, { dependency: false });
    expect(ngMocks.get(TargetService).value).toBe('original');
  });
});
