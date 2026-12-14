import { Sanitizer, SecurityContext } from '@angular/core';
import { DomSanitizer as AngularDomSanitizer } from '@angular/platform-browser';

import { MockService, ngMocks } from 'ng-mocks';

function classify() {
  return undefined;
}

function DomSanitizer() {
  return 'original';
}

// Downlevel constructors can have only non-enumerable prototype members.
function GetterService() {}

function MethodService() {}

function ChildService() {}

function DerivedService() {}

const LegacyService = function (this: { value: string }) {
  this.value = 'original';
};

describe('mock-service', () => {
  it('shares an empty array only within the same mock graph', () => {
    const rows = ['real'];
    const source = { rows, nested: { rows } };
    const first = MockService<typeof source>(source);
    const second = MockService<typeof source>(source);

    expect(first.rows).toEqual([]);
    expect(first.nested.rows).toBe(first.rows);
    first.rows.push('mock');
    expect(first.nested.rows).toEqual(['mock']);
    expect(second.rows).toEqual([]);
    expect(rows).toEqual(['real']);
  });

  it('does not execute a static parameters getter during class detection', () => {
    let calls = 0;
    class TargetService {
      public static get parameters(): undefined {
        calls += 1;

        return undefined;
      }

      public run(): string {
        return 'real';
      }
    }

    const instance = MockService(TargetService);

    expect(calls).toBe(0);
    expect(instance.run()).toBeUndefined();
  });

  it('does not execute a static toString when identifying a class', () => {
    let calls = 0;
    class TargetService {
      public static toString(): string {
        calls += 1;

        return 'TargetService';
      }

      public run(): string {
        return 'real';
      }
    }

    const instance = MockService(TargetService);

    expect(calls).toBe(0);
    expect(instance.run()).toBeUndefined();
  });

  it('supplies abstract sanitizer methods without prototype implementations', () => {
    const service = MockService(AngularDomSanitizer);

    expect(service.bypassSecurityTrustHtml('html')).toBeUndefined();
  });

  it('mocks the core sanitizer without invoking its implementation', () => {
    const service = MockService(Sanitizer);

    expect(
      service.sanitize(SecurityContext.HTML, 'html'),
    ).toBeUndefined();
  });

  it('keeps an unrelated callback named like a sanitizer callable', () => {
    const callback = MockService<typeof DomSanitizer>(DomSanitizer);
    expect(callback()).toBeUndefined();
    expect(DomSanitizer()).toBe('original');
  });

  it('detects unnamed classes', () => {
    const instance = MockService(
      class {
        private readonly value = 'unnamed';

        public echo1() {
          return this.value;
        }
      },
    );
    expect(instance.echo1()).toBeUndefined();
  });

  it('adds prefixes', () => {
    const instance = MockService(
      class {
        private readonly value = 'unnamed';

        public echo1() {
          return this.value;
        }
      },
      'prefix',
    );
    expect(instance.echo1()).toBeUndefined();
  });

  it('mocks functions with a class prefix as functions', () => {
    expect(typeof MockService(classify)).toEqual('function');
  });

  it('does not read the prototype of a proxied callback', () => {
    let reads = 0;
    const callback = new Proxy(classify, {
      get: (target, key, receiver) => {
        if (key === 'prototype') {
          reads += 1;
        }
        return Reflect.get(target, key, receiver);
      },
    });

    expect(typeof MockService(callback)).toBe('function');
    expect(reads).toBe(0);
  });

  it('recognizes an anonymous constructor with prototype methods', () => {
    LegacyService.prototype.read = () => 'real';

    const mock = MockService<{ read(): string }>(LegacyService);
    expect(mock instanceof LegacyService).toBe(true);
    expect(mock.read()).toBeUndefined();
    expect(LegacyService.prototype.read()).toBe('real');
  });

  it('keeps inherited methods on a downleveled class with only an enumerable constructor', () => {
    const parent = { read: () => 'real' };
    // ES5 inheritance helpers assign the constructor to an intermediate prototype.
    ChildService.prototype = Object.create(parent);
    ChildService.prototype.constructor = ChildService;

    const mock = MockService<typeof parent>(ChildService);
    expect(mock instanceof ChildService).toBe(true);
    expect(mock.read()).toBeUndefined();
    expect(parent.read()).toBe('real');
  });

  it('keeps inherited methods when the downleveled constructor is non-enumerable', () => {
    const parent = { read: () => 'real' };
    DerivedService.prototype = Object.create(parent, {
      constructor: { value: DerivedService },
    });

    const mock = MockService<typeof parent>(DerivedService);
    expect(mock instanceof DerivedService).toBe(true);
    expect(mock.read()).toBeUndefined();
    expect(parent.read()).toBe('real');
  });

  it('mocks a downleveled class with only a non-enumerable getter', () => {
    let reads = 0;
    Object.defineProperty(GetterService.prototype, 'value', {
      configurable: true,
      get: () => {
        reads += 1;
        return 'real';
      },
    });

    const mock = MockService<{ value: string }>(GetterService);
    expect(mock instanceof GetterService).toBe(true);
    expect(mock.value).toBeUndefined();
    mock.value = 'updated';
    expect(mock.value).toBe('updated');
    expect(reads).toBe(0);
    expect(GetterService.prototype.value).toBe('real');
    expect(reads).toBe(1);
  });

  it('mocks a downleveled class with only a non-enumerable method', () => {
    Object.defineProperty(MethodService.prototype, 'read', {
      configurable: true,
      value: () => 'real',
    });

    const mock = MockService<{ read(): string }>(MethodService);
    expect(mock instanceof MethodService).toBe(true);
    expect(mock.read()).toBeUndefined();
    expect(MethodService.prototype.read()).toBe('real');
  });

  it('uses the supplied prefix for methods on a class and its instances', () => {
    class TargetService {
      public read(): string {
        return 'real';
      }
    }

    const names: string[] = [];
    ngMocks.autoSpy(name => () => names.push(name));
    try {
      MockService(TargetService, 'custom').read();
      // A prefix can have the same name as an accessor mode.
      MockService<TargetService>(new TargetService(), 'get').read();

      expect(names).toEqual(['custom.read', 'get.read']);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('mocks downleveled classes with regexp characters as classes', () => {
    // Match the constructor call emitted by a downlevel compiler.
    function target$(this: object): void {
      Object.assign(this, target$);
    }

    expect(typeof MockService(target$)).toEqual('object');
  });
});
