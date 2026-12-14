import { ngMocks } from 'ng-mocks';

const member = Symbol('method');
const other = Symbol('method');

class Target {
  public [member](): string {
    return 'real';
  }

  public [other](): string {
    return 'other';
  }

  public get 0(): string {
    return 'original';
  }

  public set 0(value: string) {
    throw new Error(value);
  }
}

describe('ng-mocks-stub:property-keys', () => {
  it('stubs one symbol method without changing a different symbol with the same description', () => {
    const target = new Target();
    const method = ngMocks.stub(target, member);

    expect(target[member]).toBe(method);
    expect(target[member]()).toBeUndefined();
    expect(target[other]()).toBe('other');
    expect(ngMocks.stub(target, member)).toBe(method);
  });

  it('keeps the inherited getter when stubbing only the setter', () => {
    const target = new Target();
    ngMocks.stub(target, 0, 'set');

    target[0] = 'updated';
    expect(target[0]).toBe('original');
  });

  it('pairs getter and setter stubs for a numeric key', () => {
    const target = new Target();
    const getter = ngMocks.stub(target, 0, 'get');
    const setter = ngMocks.stub(target, 0, 'set');
    const descriptor = Object.getOwnPropertyDescriptor(target, 0);

    expect(descriptor!.get).toBe(getter);
    expect(descriptor!.set).toBe(setter);
    expect(target[0]).toBeUndefined();
    target[0] = 'updated';
    expect(target[0]).toBe('updated');
  });

  it('can shadow an inherited accessor with both accessors disabled', () => {
    const target = new Target();
    const overrides: Partial<Target> = {};
    Object.defineProperty(overrides, 0, {
      configurable: true,
      get: undefined,
      set: undefined,
    });

    ngMocks.stub(target, overrides);
    expect(target[0]).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(target, 0)).toEqual(
      Object.getOwnPropertyDescriptor(overrides, 0),
    );
    expect(new Target()[0]).toBe('original');
  });
});
