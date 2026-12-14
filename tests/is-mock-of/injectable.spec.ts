import { Injectable } from '@angular/core';

import {
  isMockControlValueAccessor,
  isMockOf,
  isMockValidator,
  MockService,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public echo(): string {
    return 'real';
  }
}

describe('isMockOf:injectable', () => {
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
