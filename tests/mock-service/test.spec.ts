import { MockService } from 'ng-mocks';

describe('mock-service', () => {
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

  it('mocks downleveled classes with regexp characters as classes', () => {
    // Match the constructor call emitted by a downlevel compiler.
    function target$(this: object): void {
      Object.assign(this, target$);
    }

    expect(typeof MockService(target$)).toEqual('object');
  });
});
