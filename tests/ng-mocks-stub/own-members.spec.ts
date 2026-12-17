import { ngMocks } from 'ng-mocks';

describe('ng-mocks-stub:own members', () => {
  it('copies application data named constructor', () => {
    const target = { constructor: 'initial' };

    ngMocks.stub(target, { constructor: 'updated' });

    expect(target.constructor).toBe('updated');
    expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
  });

  it('copies a constructor accessor without reading it', () => {
    let reads = 0;
    const writes: string[] = [];
    const overrides = { constructor: '' };
    Object.defineProperty(overrides, 'constructor', {
      get: () => {
        reads += 1;
        return 'override';
      },
      set: (value: string) => {
        writes.push(value);
      },
    });
    const target = { constructor: 'initial' };

    ngMocks.stub(target, overrides);
    expect(reads).toBe(0);
    target.constructor = 'updated';
    expect(writes).toEqual(['updated']);
    expect(target.constructor).toBe('override');
    expect(reads).toBe(1);
  });

  it('preserves a normal class constructor when copying an instance', () => {
    class Service {
      public label = 'service';
    }
    const target = { label: 'initial' };

    ngMocks.stub(target, new Service());

    expect(target.label).toBe('service');
    expect(target.constructor).toBe(Object);
  });

  it('keeps an explicit member replacement on its own target', () => {
    const read = () => 'replacement';
    const target = { read: () => 'original' };
    ngMocks.stubMember(target, 'read', read);

    expect(ngMocks.stub(target, 'read')).toBe(read);
    expect(target.read()).toBe('replacement');
    expect(ngMocks.stub({ read }, 'read')).not.toBe(read);
  });

  it('keeps a callback installed by a partial stub', () => {
    const read = () => 'replacement';
    const target = { read: () => 'original' };
    ngMocks.stub(target, { read });

    expect(ngMocks.stub(target, 'read')).toBe(read);
    expect(target.read()).toBe('replacement');
  });

  it('ignores a false spy marker without evaluating an accessor', () => {
    let reads = 0;
    const read = Object.assign(() => 'original', {
      _isMockFunction: false,
    });
    Object.defineProperty(read, '__ngMocks', {
      get: () => {
        reads += 1;
        return true;
      },
    });

    const target = { read };
    expect(ngMocks.stub(target, 'read')).not.toBe(read);
    expect(target.read()).toBeUndefined();
    expect(reads).toBe(0);
  });

  it('stubs a real method with unrelated "and" and "calls" fields', () => {
    let reads = 0;
    let calls = 0;
    const read = Object.assign(
      () => {
        calls += 1;
        return 'original';
      },
      { calls: 0 },
    );
    Object.defineProperty(read, 'and', {
      get: () => {
        reads += 1;
        return undefined;
      },
    });
    const target = { read };

    const stub = ngMocks.stub(target, 'read');
    expect(target.read).toBe(stub);
    expect(target.read()).toBeUndefined();
    expect(calls).toBe(0);
    expect(reads).toBe(0);
  });

  it('requires a call tracker before keeping a callback with a strategy', () => {
    const read = Object.assign(() => 'original', {
      and: { returnValue: () => 'configured' },
      calls: {},
    });
    const target = { read };

    expect(ngMocks.stub(target, 'read')).not.toBe(read);
    expect(target.read()).toBeUndefined();
  });

  it('leaves locked methods intact', () => {
    const target = Object.freeze({ read: () => 'original' });
    expect(ngMocks.stub(target, 'read')).toBe(target.read);
    expect(target.read()).toBe('original');
  });

  it('keeps a callback already marked as a spy', () => {
    const read = Object.assign(() => 'recorded', {
      _isMockFunction: true,
    });
    const target = { read };

    expect(ngMocks.stub(target, 'read')).toBe(read);
    expect(target.read()).toBe('recorded');
  });

  it('replaces an own method once and reuses the stub', () => {
    let calls = 0;
    const target = {
      read: () => {
        calls += 1;
        return 'original';
      },
    };
    const original = target.read;
    const stub = ngMocks.stub(target, 'read');

    expect(target.read).toBe(stub);
    expect(target.read).not.toBe(original);
    expect(target.read()).toBeUndefined();
    expect(calls).toBe(0);
    expect(ngMocks.stub(target, 'read')).toBe(stub);
  });

  it('keeps generated accessor state local to the object', () => {
    const parent = { value: 0 };
    ngMocks.stub(parent, 'value', 'get');
    ngMocks.stub(parent, 'value', 'set');
    parent.value = 1;
    const child: typeof parent = Object.create(parent);
    ngMocks.stub(child, 'value', 'get');

    parent.value = 2;
    expect(parent.value).toBe(2);
    expect(child.value).toBeUndefined();
    ngMocks.stub(child, 'value', 'set');
    child.value = 3;
    expect(child.value).toBe(3);
    expect(parent.value).toBe(2);
  });

  it('retains the supplied prototype setter when installing a getter', () => {
    const writes: string[] = [];
    const setter = (value: string) => {
      writes.push(value);
    };
    const parent = { value: '' };
    ngMocks.stubMember(parent, 'value', setter, 'set');
    const child: typeof parent = Object.create(parent);

    ngMocks.stub(child, 'value', 'get');
    ngMocks.stubMember(parent, 'value', () => undefined, 'set');
    expect(ngMocks.stub(child, 'value', 'set')).toBe(setter);
    child.value = 'local';
    expect(writes).toEqual(['local']);
  });

  it('retains the supplied prototype getter when installing an explicit setter', () => {
    const getter = () => 'original';
    const parent = { value: '' };
    ngMocks.stubMember(parent, 'value', getter, 'get');
    const child: typeof parent = Object.create(parent);

    ngMocks.stubMember(child, 'value', () => undefined, 'set');
    ngMocks.stubMember(parent, 'value', () => 'updated', 'get');
    expect(ngMocks.stub(child, 'value', 'get')).toBe(getter);
    expect(child.value).toBe('original');
    expect(parent.value).toBe('updated');
  });

  it('keeps a local setter when stubbing an inherited generated getter', () => {
    const parent = { value: 0 };
    ngMocks.stub(parent, 'value', 'get');
    ngMocks.stub(parent, 'value', 'set');
    parent.value = 1;
    const child: typeof parent = Object.create(parent);

    ngMocks.stub(child, 'value', 'get');
    expect(child.value).toBeUndefined();
    child.value = 2;
    expect(child.value).toBe(2);
    expect(parent.value).toBe(1);
  });

  it('keeps the inherited value when stubbing a generated setter', () => {
    const parent = { value: 0 };
    ngMocks.stub(parent, 'value', 'get');
    ngMocks.stub(parent, 'value', 'set');
    parent.value = 1;
    const child: typeof parent = Object.create(parent);

    ngMocks.stub(child, 'value', 'set');
    parent.value = 2;
    expect(child.value).toBe(1);
    child.value = 3;
    expect(child.value).toBe(3);
    expect(parent.value).toBe(2);
  });

  it('preserves a method stub installed as a setter', () => {
    const target = { value: 0 };
    const setter = ngMocks.stub({ write: () => undefined }, 'write');
    ngMocks.stubMember(target, 'value', setter, 'set');
    ngMocks.stub(target, 'value', 'get');
    target.value = 1;

    expect(target.value).toBeUndefined();
    expect(
      Object.getOwnPropertyDescriptor(target, 'value')!.set,
    ).toBe(setter);
  });

  it('replaces an own getter and preserves the setter', () => {
    let reads = 0;
    let written = '';
    const target = {
      get value() {
        reads += 1;
        return 'original';
      },
      set value(value: string) {
        written = value;
      },
    };
    const setter = Object.getOwnPropertyDescriptor(
      target,
      'value',
    )!.set;
    const getter = ngMocks.stub(target, 'value', 'get');

    expect(
      Object.getOwnPropertyDescriptor(target, 'value')!.set,
    ).toBe(setter);
    expect(target.value).toBeUndefined();
    expect(reads).toBe(0);
    target.value = 'updated';
    expect(written).toBe('updated');
    expect(ngMocks.stub(target, 'value', 'get')).toBe(getter);
  });

  it('replaces an own setter and preserves the getter', () => {
    const writes: string[] = [];
    const target = {
      get value() {
        return 'original';
      },
      set value(value: string) {
        writes.push(value);
      },
    };
    const getter = Object.getOwnPropertyDescriptor(
      target,
      'value',
    )!.get;
    const setter = ngMocks.stub(target, 'value', 'set');

    target.value = 'updated';
    expect(writes).toEqual([]);
    expect(
      Object.getOwnPropertyDescriptor(target, 'value')!.get,
    ).toBe(getter);
    expect(target.value).toBe('original');
    expect(ngMocks.stub(target, 'value', 'set')).toBe(setter);
  });
});
