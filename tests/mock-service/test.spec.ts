import { MockService, ngMocks } from 'ng-mocks';

describe('mock-service', () => {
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
    const classify = () => undefined;
    (classify as any).prototype = {};
    classify.toString = () => 'function classify() {}';

    expect(typeof MockService(classify)).toEqual('function');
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
