import { ngMocks } from 'ng-mocks';

describe('ng-mocks-stub-member:inherited accessors', () => {
  it('replaces an inherited setter without reading its proxy marker getter', () => {
    let reads = 0;
    const writes: number[] = [];
    const set = (value: number) => writes.push(value);
    Object.defineProperty(set, '__ngMocksProxy', {
      get: () => {
        reads += 1;
        return true;
      },
    });
    const parent = { value: 0 };
    ngMocks.stubMember(parent, 'value', set, 'set');
    const child: typeof parent = Object.create(parent);

    ngMocks.stubMember(child, 'value', 1);
    expect(reads).toBe(0);
    expect(writes).toEqual([]);
    expect(child.value).toBe(1);
    parent.value = 2;
    expect(writes).toEqual([2]);
  });

  it('keeps writes local when replacing a generated getter', () => {
    const parent = { value: 0 };
    ngMocks.stub(parent, 'value', 'get');
    ngMocks.stub(parent, 'value', 'set');
    parent.value = 1;
    const child: typeof parent = Object.create(parent);
    const get = () => 2;
    ngMocks.stubMember(child, 'value', get, 'get');

    child.value = 3;
    expect(parent.value).toBe(1);
    expect(child.value).toBe(2);
    expect(ngMocks.stub(child, 'value', 'get')).toBe(get);
  });

  it('keeps the inherited value local when replacing a generated setter', () => {
    const parent = { value: 0 };
    ngMocks.stub(parent, 'value', 'get');
    ngMocks.stub(parent, 'value', 'set');
    parent.value = 1;
    const child: typeof parent = Object.create(parent);
    const writes: number[] = [];
    const set = (value: number) => writes.push(value);
    ngMocks.stubMember(child, 'value', set, 'set');

    expect(child.value).toBe(1);
    parent.value = 2;
    child.value = 3;
    expect(child.value).toBe(1);
    expect(parent.value).toBe(2);
    expect(writes).toEqual([3]);
    expect(ngMocks.stub(child, 'value', 'set')).toBe(set);
  });

  it('preserves the opposite real accessor on the prototype', () => {
    const writes: number[] = [];
    const parent = {
      get value() {
        return 1;
      },
      set value(value: number) {
        writes.push(value);
      },
    };
    const child: typeof parent = Object.create(parent);
    ngMocks.stubMember(child, 'value', () => 2, 'get');

    child.value = 3;
    expect(writes).toEqual([3]);
    expect(child.value).toBe(2);
    expect(parent.value).toBe(1);
    expect(Object.getOwnPropertyDescriptor(child, 'value')!.set).toBe(
      Object.getOwnPropertyDescriptor(parent, 'value')!.set,
    );
  });
});
