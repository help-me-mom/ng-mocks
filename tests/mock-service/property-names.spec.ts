import { Injectable } from '@angular/core';

import { isMockOf, MockService, ngMocks } from 'ng-mocks';

describe('mock-service:property names', () => {
  it('mocks an inherited callback named constructor', () => {
    let calls = 0;
    const prototype = {
      constructor: () => {
        calls += 1;
        return 'original';
      },
    };
    const source: typeof prototype = Object.create(prototype);

    const mock = MockService<typeof source>(source);
    expect(mock.constructor).not.toBe(source.constructor);
    expect(mock.constructor()).toBeUndefined();
    expect(calls).toBe(0);
    expect(source.constructor()).toBe('original');
    expect(calls).toBe(1);
  });

  it('isolates an inherited constructor accessor from the mock', () => {
    let reads = 0;
    const writes: string[] = [];
    const prototype = { constructor: '' };
    Object.defineProperty(prototype, 'constructor', {
      get: () => {
        reads += 1;
        return 'original';
      },
      set: (value: string) => {
        writes.push(value);
      },
    });
    const source: typeof prototype = Object.create(prototype);

    const mock = MockService<typeof source>(source);
    expect(Object.getPrototypeOf(mock) === prototype).toBe(true);
    expect(mock.constructor).toBeUndefined();
    mock.constructor = 'mock';
    expect(mock.constructor).toBe('mock');
    expect(reads).toBe(0);
    expect(writes).toEqual([]);

    source.constructor = 'source';
    expect(source.constructor).toBe('original');
    expect(reads).toBe(1);
    expect(writes).toEqual(['source']);
  });

  it('keeps the mock marker when the prototype declares a getter with that name', () => {
    @Injectable()
    class Service {
      public get __ngMocks(): boolean {
        return false;
      }
    }

    expect(isMockOf(MockService(Service), Service, 'i')).toBe(true);
    expect(new Service().__ngMocks).toBe(false);
  });

  it('retains the mock marker when the original instance has a field with the same name', () => {
    @Injectable()
    class Service {
      public __ngMocks = false;
    }

    const source = new Service();
    const mock = MockService<Service>(source);
    expect(isMockOf(mock, Service, 'i')).toBe(true);
    expect(source.__ngMocks).toBe(false);
  });

  it('does not use inherited object members as lists of extra methods', () => {
    class NamedService {
      public read(): string {
        return 'real';
      }
    }

    Object.defineProperty(NamedService, 'name', {
      value: 'toString',
    });

    const mock = MockService(NamedService);
    expect(mock.read()).toBeUndefined();
    expect(new NamedService().read()).toBe('real');
  });

  it('does not execute a class name getter to label the mock', () => {
    let reads = 0;
    class NamedService {
      public read(): string {
        return 'real';
      }
    }

    Object.defineProperty(NamedService, 'name', {
      get: () => {
        reads += 1;
        return 'NamedService';
      },
    });

    const mock = MockService(NamedService);
    expect(mock.read()).toBeUndefined();
    expect(reads).toBe(0);
  });

  it('does not read a callback name getter to label the mock', () => {
    let reads = 0;
    const callback = () => 'real';
    Object.defineProperty(callback, 'name', {
      get: () => {
        reads += 1;
        return 'namedCallback';
      },
    });

    const mock = MockService<typeof callback>(callback);
    expect(mock()).toBeUndefined();
    expect(callback()).toBe('real');
    expect(reads).toBe(0);
  });

  it('allows a class to use its static name for non-string data', () => {
    class NamedService {
      public read(): string {
        return 'real';
      }
    }

    Object.defineProperty(NamedService, 'name', { value: 42 });
    const mock = MockService(NamedService);
    expect(mock.read()).toBeUndefined();
    expect(new NamedService().read()).toBe('real');
  });

  it('keeps the fallback label for a callback without name metadata', () => {
    const callback = () => 'real';
    Reflect.deleteProperty(callback, 'name');
    Object.setPrototypeOf(callback, null);
    const names: string[] = [];
    ngMocks.autoSpy(name => () => names.push(name));
    try {
      MockService<typeof callback>(callback)();
      expect(names).toEqual(['func:arrowFunction']);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('does not read a callback prototype getter during class detection', () => {
    let reads = 0;
    // Bound functions have no built-in prototype property, even in ES5.
    const callback = (() => 'real').bind(undefined);
    Object.defineProperty(callback, 'prototype', {
      get: () => {
        reads += 1;
        return undefined;
      },
    });

    const mock = MockService<typeof callback>(callback);
    expect(mock()).toBeUndefined();
    expect(callback()).toBe('real');
    expect(reads).toBe(0);
  });

  it('does not read the prototype getter when stubbing a different member', () => {
    let reads = 0;
    class Service {
      public get prototype(): string {
        reads += 1;
        return 'real';
      }

      public read(): string {
        return 'real';
      }
    }

    const instance = new Service();
    const stub = ngMocks.stub(instance, 'read');
    expect(instance.read).toBe(stub);
    expect(instance.read()).toBeUndefined();
    expect(reads).toBe(0);
    expect(instance.prototype).toBe('real');
    expect(reads).toBe(1);
  });

  it('uses the callable prototype label without invoking its name getter', () => {
    let reads = 0;
    class Service {
      public readonly prototype = () => 'real';

      public read(): string {
        return 'real';
      }
    }

    const named = new Service();
    Object.defineProperty(named.prototype, 'name', {
      value: 'custom$',
    });
    const accessor = new Service();
    Object.defineProperty(accessor.prototype, 'name', {
      get: () => {
        reads += 1;
        return 'ignored';
      },
    });

    const names: string[] = [];
    ngMocks.autoSpy(name => () => names.push(name));
    try {
      ngMocks.stub(named, 'read')();
      ngMocks.stub(accessor, 'read')();
      expect(names).toEqual(['custom$.read', 'arrowFunction.read']);
      expect(reads).toBe(0);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps object methods hidden behind primitive fields', () => {
    const source = {
      toString: 'text',
      valueOf: false,
      label: 'data',
    };
    const mock = MockService<typeof source>(source);

    expect(mock.toString).toBeUndefined();
    expect(mock.valueOf).toBeUndefined();
    // Ordinary primitive fields can still be omitted from the mock.
    expect(
      Object.getOwnPropertyDescriptor(mock, 'label'),
    ).toBeUndefined();
    expect(Object.getPrototypeOf(mock)).toBe(Object.prototype);
    expect(source.toString).toBe('text');
    expect(source.valueOf).toBe(false);
  });

  it('mocks a non-enumerable own method shared with an ordinary field', () => {
    const read = () => 'real';
    const source = { read, load: read };
    Object.defineProperty(source, 'load', { enumerable: false });

    const mock = MockService<typeof source>(source);
    expect(Object.keys(mock)).not.toContain('load');
    expect(mock.load).toBe(mock.read);
    expect(mock.load()).toBeUndefined();
    expect(source.load()).toBe('real');
  });

  it('shares a method stub with an instance field that aliases it', () => {
    class Service {
      public readonly load = this.read;

      public read(): string {
        return 'original';
      }
    }

    const source = new Service();
    const mock = MockService<Service>(source);
    const sibling = MockService<Service>(source);

    expect(mock.load).toBe(mock.read);
    expect(mock.load()).toBeUndefined();
    expect(sibling.load).toBe(sibling.read);
    expect(sibling.read).not.toBe(mock.read);
    expect(source.load()).toBe('original');
  });

  it('shares a method stub between two names on the prototype', () => {
    class Service {
      public read(): string {
        return 'original';
      }

      public load(): string {
        return 'other';
      }
    }
    Service.prototype.load = Service.prototype.read;

    const mock = MockService(Service);
    expect(mock.load).toBe(mock.read);
    expect(mock.read()).toBeUndefined();
    expect(new Service().load()).toBe('original');
  });

  it('keeps method aliases local to each service in one mock graph', () => {
    class Service {
      public readonly load = this.read;

      public read(): string {
        return 'original';
      }
    }

    const first = new Service();
    const source = { first, same: first, second: new Service() };
    const mock = MockService<typeof source>(source);
    expect(mock.same).toBe(mock.first);
    expect(mock.first.load).toBe(mock.first.read);
    expect(mock.second.load).toBe(mock.second.read);
    expect(mock.first.read).not.toBe(mock.second.read);
  });

  it('shares method aliases referenced before and after the service in a mock graph', () => {
    class Service {
      public readonly load = this.read;
      public readonly save = this.write;

      public read(): string {
        return 'original';
      }

      public write(): string {
        return 'saved';
      }
    }

    const client = new Service();
    const source = {
      request: client.load,
      client,
      submit: client.save,
    };
    const mock = MockService<typeof source>(source);
    expect(mock.request).toBe(mock.client.load);
    expect(mock.client.load).toBe(mock.client.read);
    expect(mock.submit).toBe(mock.client.save);
    expect(mock.client.save).toBe(mock.client.write);
    expect(mock.request).not.toBe(mock.submit);
    expect(mock.request()).toBeUndefined();
    expect(mock.submit()).toBeUndefined();
  });

  it('keeps method aliases in nested options local to their owner', () => {
    class Service {
      public readonly load = this.read;
      public readonly options: { load: () => string };

      public constructor(public readonly child?: Service) {
        // The child has its own stub for the same prototype method.
        this.options = { load: this.load };
      }

      public read(): string {
        return 'original';
      }
    }

    const source = new Service(new Service());
    const mock = MockService<Service>(source);
    expect(mock.options.load).toBe(mock.load);
    expect(mock.child!.options.load).toBe(mock.child!.load);
    expect(mock.options.load).not.toBe(mock.child!.options.load);
    expect(mock.options.load()).toBeUndefined();
    expect(source.options.load()).toBe('original');
  });

  it('keeps a method hidden by a non-enumerable own getter without reading it', () => {
    let reads = 0;
    class Service {
      public read(): string {
        return 'original';
      }
    }

    const source = new Service();
    Object.defineProperty(source, 'read', {
      get: () => {
        reads += 1;
        return 'real';
      },
    });

    const mock = MockService<{ read: string }>(source);
    expect(Object.keys(mock)).not.toContain('read');
    expect(mock.read).toBeUndefined();
    mock.read = 'mock';
    expect(mock.read).toBe('mock');
    expect(reads).toBe(0);
    expect(new Service().read()).toBe('original');
  });

  it('keeps an accessor with both halves disabled as a mock property', () => {
    class Service {
      public value?: string;
    }
    Object.defineProperty(Service.prototype, 'value', {
      get: undefined,
      set: undefined,
    });

    const mock = MockService(Service);
    expect(mock.value).toBeUndefined();
    mock.value = 'updated';
    expect(mock.value).toBe('updated');
    expect(Service.prototype.value).toBeUndefined();
  });

  it('keeps a method disabled on a child prototype', () => {
    class Parent {
      public read(): string {
        return 'original';
      }
    }
    class Child extends Parent {}
    Object.defineProperty(Child.prototype, 'read', {
      value: undefined,
    });

    expect(MockService(Child).read).toBeUndefined();
    expect(MockService<Child>(new Child()).read).toBeUndefined();
    expect(new Child().read).toBeUndefined();
    expect(new Parent().read()).toBe('original');
  });

  it('keeps an inherited method hidden by an explicit undefined', () => {
    class Service {
      public read(): string {
        return 'real';
      }
    }

    const source = new Service();
    Object.defineProperty(source, 'read', {
      enumerable: true,
      value: undefined,
    });

    const mock = MockService<Service>(source);
    expect(mock instanceof Service).toBe(true);
    expect(mock.read).toBeUndefined();
    expect(source.read).toBeUndefined();
    expect(new Service().read()).toBe('real');
  });

  it('preserves an own __proto__ callback without changing the prototype', () => {
    const source = { read: () => 'real' };
    // A data property with this name must bypass the inherited prototype setter.
    Object.defineProperty(source, '__proto__', {
      enumerable: true,
      value: source.read,
    });

    const mock = MockService<typeof source>(source);
    const own = Object.getOwnPropertyDescriptor(mock, '__proto__');
    expect(own && own.value).toBe(mock.read);
    expect(mock.read()).toBeUndefined();
    expect(Object.getPrototypeOf(mock)).toBe(Object.prototype);
    expect(source.read()).toBe('real');
  });
});
