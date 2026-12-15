import { Injectable } from '@angular/core';

import {
  isMockControlValueAccessor,
  isMockOf,
  isMockValidator,
  isNgDef,
  MockService,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public echo(): string {
    return 'real';
  }
}

describe('isMockOf:injectable', () => {
  it('does not read a real service getter named __ngMocks', () => {
    let reads = 0;
    const instance = new TargetService();
    Object.defineProperty(instance, '__ngMocks', {
      get: () => {
        reads += 1;
        return true;
      },
    });

    expect(isMockOf(instance, TargetService, 'i')).toBe(false);
    expect(reads).toBe(0);
  });

  it('recognizes a service through an intermediate prototype', () => {
    const prototype: TargetService = Object.create(
      TargetService.prototype,
    );
    const source: TargetService = Object.create(prototype);
    const instance = MockService<TargetService>(source);

    expect(Object.getPrototypeOf(instance)).toBe(prototype);
    expect(isMockOf(instance, TargetService, 'i')).toBe(true);
    expect(instance.echo()).toBeUndefined();
  });

  it('distinguishes injectable tokens that share a prototype', () => {
    // A bound constructor can expose the same prototype under a separate DI token.
    const OtherService = TargetService.bind(undefined);
    Object.defineProperty(OtherService, 'prototype', {
      value: TargetService.prototype,
    });
    Injectable()(OtherService);
    const instance = MockService(TargetService);

    expect(isNgDef(OtherService, 'i')).toBe(true);
    expect(isMockOf(instance, OtherService, 'i')).toBe(false);
    expect(isMockOf(instance, TargetService, 'i')).toBe(true);
  });

  it('ignores a constructor callback on the service prototype that points to another token', () => {
    @Injectable()
    class SourceService {}
    Object.defineProperty(SourceService.prototype, 'constructor', {
      value: TargetService,
    });

    const instance = MockService(SourceService);

    expect(isMockOf(instance, SourceService, 'i')).toBe(true);
    expect(isMockOf(instance, TargetService, 'i')).toBe(false);
    expect(Object.getPrototypeOf(instance)).toBe(
      SourceService.prototype,
    );
  });

  it('recognizes a mocked service with an own constructor field', () => {
    const instance = MockService(TargetService);
    Object.defineProperty(instance, 'constructor', { value: 'data' });

    expect(isMockOf(instance, TargetService, 'i')).toBe(true);
    expect(isMockOf(instance, TargetService, 'd')).toBe(false);
    expect(instance.echo()).toBeUndefined();
  });

  it('returns false for a missing instance', () => {
    expect(isMockOf(undefined, TargetService, 'i')).toBe(false);
  });

  it('does not identify a mock service as a form accessor', () => {
    const instance = MockService(TargetService);

    expect(isMockControlValueAccessor(instance)).toBe(false);
  });

  it('does not identify a mock service as a validator', () => {
    const instance = MockService(TargetService);

    expect(isMockValidator(instance)).toBe(false);
  });

  it('recognizes and narrows a mocked injectable', () => {
    const instance: object = MockService(TargetService);

    expect(isMockOf(instance, TargetService, 'i')).toBe(true);
    if (isMockOf(instance, TargetService, 'i')) {
      expect(instance.echo()).toBeUndefined();
    }
    expect(isMockOf(new TargetService(), TargetService, 'i')).toBe(
      false,
    );
    expect(isMockOf(instance, TargetService, 'd')).toBe(false);
  });
});
