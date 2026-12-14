import { InjectionToken } from '@angular/core';

import {
  isNgDef,
  isNgInjectionToken,
  MockService,
  ngMocks,
} from 'ng-mocks';

describe('mock-service:token metadata', () => {
  it('returns false for falsy values in both token checks', () => {
    expect(isNgInjectionToken(0)).toBe(false);
    expect(isNgDef(undefined, 't')).toBe(false);
  });

  it('recognizes the data field on an Angular token', () => {
    const token = new InjectionToken<string>('value');

    expect(isNgInjectionToken(token)).toBe(true);
    expect(MockService(token)).toBeUndefined();
  });

  it('does not execute a getter to identify a token', () => {
    let reads = 0;
    const source = {
      get ngMetadataName() {
        reads += 1;
        return 'InjectionToken';
      },
    };

    expect(isNgInjectionToken(source)).toBe(false);
    expect(reads).toBe(0);
  });

  it('mocks an own ngMetadataName getter without reading it', () => {
    let reads = 0;
    const source = {
      get ngMetadataName() {
        reads += 1;
        return 'service';
      },
      run: () => 'real',
    };

    const mock = MockService<typeof source>(source);
    expect(mock.ngMetadataName).toBeUndefined();
    expect(mock.run()).toBeUndefined();
    expect(reads).toBe(0);
  });

  it('does not read inherited metadata when naming mock methods', () => {
    let reads = 0;
    class Parent {
      public get ngMetadataName(): string {
        reads += 1;
        return 'parent';
      }
    }
    class TargetService extends Parent {
      public run(): string {
        return 'real';
      }
    }

    const mock = MockService(TargetService);
    expect(mock.run()).toBeUndefined();
    expect(mock.ngMetadataName).toBeUndefined();
    expect(reads).toBe(0);
  });

  it('copies a stub getter without evaluating it', () => {
    let reads = 0;
    const target = { ngMetadataName: 'initial' };
    ngMocks.stub(target, {
      get ngMetadataName() {
        reads += 1;
        return 'stub';
      },
    });

    expect(reads).toBe(0);
    expect(target.ngMetadataName).toBe('stub');
    expect(reads).toBe(1);
  });
});
