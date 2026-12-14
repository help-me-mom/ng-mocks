import { MockService } from 'ng-mocks';

describe('MockService:bound callback', () => {
  it('ignores a prototype inherited by a bound callback', () => {
    class Base {}
    const callback = (() => 1).bind(undefined);
    Object.setPrototypeOf(callback, Base);

    const mock = MockService<typeof callback>(callback);
    expect(mock()).toBeUndefined();
    expect(callback()).toBe(1);
  });

  it('keeps a callback with parameter metadata callable', () => {
    const callback = Object.assign((() => 1).bind(undefined), {
      parameters: [] as string[],
    });

    const mock = MockService<typeof callback>(callback);
    expect(mock()).toBeUndefined();
    expect(callback()).toBe(1);
  });

  it('does not read a prototype getter on a callback with metadata', () => {
    let reads = 0;
    const callback = Object.assign((() => 1).bind(undefined), {
      parameters: [] as string[],
    });
    Object.defineProperty(callback, 'prototype', {
      get: () => {
        reads += 1;
        return {};
      },
    });

    const mock = MockService<typeof callback>(callback);
    expect(reads).toBe(0);
    expect(mock()).toBeUndefined();
  });

  it('mocks a bound callback', () => {
    const callback = (() => 1).bind(null);
    expect(typeof MockService(callback)).toBe('function');
  });

  it('mocks a bound callback with empty parameters metadata', () => {
    const callback = Object.assign((() => 1).bind(null), {
      parameters: undefined,
    });
    expect(typeof MockService(callback)).toBe('function');
  });
});
