import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {}

const SERVICE = new InjectionToken<TargetService>('service');
const VALUE = new InjectionToken<string>('value');

describe('MockBuilder:provider getters', () => {
  afterEach(ngMocks.reset);

  it('reads a fresh factory once per build', () => {
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: VALUE,
      get useFactory() {
        reads += 1;
        return () => 'current';
      },
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(VALUE)).toBe('current');
  });

  it('uses the same multi flag for grouping and dependency discovery', () => {
    const values = new InjectionToken<string[]>('values');
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: values,
      get multi() {
        reads += 1;
        return true;
      },
      useValue: 'current',
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(values)).toEqual(['current']);
  });

  it('leaves a value getter for Angular to read after the build', () => {
    let value = 'initial';
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: VALUE,
      get useValue() {
        reads += 1;
        return value;
      },
    });
    builder.build();
    const metadata = builder.build();
    expect(reads).toBe(0);

    value = 'current';
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(VALUE)).toBe('current');
  });

  it('reads the class once for each build that discovers its dependencies', () => {
    let reads = 0;
    const builder = MockBuilder().provide({
      provide: SERVICE,
      get useClass() {
        reads += 1;
        return TargetService;
      },
    });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SERVICE) instanceof TargetService).toBe(true);
  });

  it('reads an alias once per build when discovering root dependencies', () => {
    let reads = 0;
    const builder = MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide(TargetService)
      .provide({
        provide: SERVICE,
        get useExisting() {
          reads += 1;
          return TargetService;
        },
      });

    builder.build();
    expect(reads).toBe(1);
    const metadata = builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SERVICE)).toBe(ngMocks.get(TargetService));
  });
});
