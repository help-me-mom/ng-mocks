import {
  Inject,
  Injectable,
  InjectionToken,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const API = new InjectionToken<string>('api');
const RESULT = new InjectionToken<string>('result');

@Injectable()
class Consumer {
  public constructor(
    @Optional() @Inject(API) public readonly api: string | null,
  ) {}
}

/**
 * Registering an undefined mock for a missing optional dependency changes Angular's null result.
 * Check constructor and factory injection, and preserve explicit providers even when their value is undefined.
 */
describe('MockBuilder:optional token', () => {
  it('receives null in an Angular factory without a provider', () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: RESULT,
          useFactory: (api: string | null) =>
            api === null ? 'absent' : 'present',
          deps: [[new Optional(), new Inject(API)]],
        },
      ],
    });
    expect(ngMocks.get(RESULT)).toBe('absent');
  });

  it('leaves a factory dependency with an Inject decorator absent', async () => {
    await MockBuilder().provide({
      provide: RESULT,
      useFactory: (api: string | null) =>
        api === null ? 'absent' : 'present',
      deps: [[new Optional(), new Inject(API)]],
    });
    expect(ngMocks.get(RESULT)).toBe('absent');
  });

  it('leaves a plain optional factory token absent', async () => {
    await MockBuilder().provide({
      provide: RESULT,
      useFactory: (api: string | null) =>
        api === null ? 'absent' : 'present',
      deps: [[new Optional(), API]],
    });
    expect(ngMocks.get(RESULT)).toBe('absent');
  });

  it('leaves an optional constructor token absent', async () => {
    await MockBuilder().provide(Consumer);
    expect(ngMocks.get(Consumer).api).toBeNull();
  });

  it('keeps an explicit undefined provider for an optional parameter', async () => {
    await MockBuilder()
      .provide(Consumer)
      .provide({ provide: API, useValue: undefined });
    expect(ngMocks.get(Consumer).api).toBeUndefined();
  });

  it('keeps an explicit value on a subsequent build', async () => {
    const builder = MockBuilder().provide(Consumer);
    builder.build();
    await builder.provide({ provide: API, useValue: 'configured' });
    expect(ngMocks.get(Consumer).api).toBe('configured');
  });
});
