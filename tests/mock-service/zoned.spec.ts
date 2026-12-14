import { MockService } from 'ng-mocks';

function callback() {
  return 'real';
}

describe('mock-service:zoned', () => {
  it('mocks a callback when Zone.js cannot read its original source', () => {
    // Zone.js reads the delegate in its patched Function.prototype.toString.
    const proxy = new Proxy(callback, {
      get: (target, key, receiver) => {
        if (key === '__zone_symbol__OriginalDelegate') {
          throw new Error('inaccessible');
        }
        return Reflect.get(target, key, receiver);
      },
    });

    const mock = MockService<typeof callback>(proxy);
    expect(mock()).toBeUndefined();
    expect(proxy()).toBe('real');
  });
});
