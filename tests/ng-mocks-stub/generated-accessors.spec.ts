import { ngMocks } from 'ng-mocks';

describe('ng-mocks-stub:generated accessors', () => {
  it('copies the current value without sharing later writes', () => {
    const source = { value: 0 };
    ngMocks.stub(source, 'value', 'get');
    ngMocks.stub(source, 'value', 'set');
    source.value = 1;

    const first = ngMocks.stub({ value: 0 }, source);
    const second = ngMocks.stub({ value: 0 }, source);
    expect(first.value).toBe(1);
    expect(second.value).toBe(1);

    first.value = 2;
    expect(source.value).toBe(1);
    source.value = 3;
    expect(first.value).toBe(2);
    expect(second.value).toBe(1);
  });

  it('keeps a copied getter local when adding a setter', () => {
    const source = { value: 0 };
    ngMocks.stub(source, 'value', 'get');
    const target = ngMocks.stub({ value: 0 }, source);

    ngMocks.stub(target, 'value', 'set');
    target.value = 2;

    expect(target.value).toBe(2);
    expect(source.value).toBeUndefined();
  });

  it('keeps a copied setter local when adding a getter', () => {
    const source = { value: 0 };
    ngMocks.stub(source, 'value', 'set');
    const target = ngMocks.stub({ value: 0 }, source);

    ngMocks.stub(target, 'value', 'get');
    target.value = 2;
    expect(target.value).toBe(2);

    source.value = 3;
    expect(target.value).toBe(2);
  });

  it('keeps a copied getter local when the source gains a setter', () => {
    const source = { value: 0 };
    const get = ngMocks.stub(source, 'value', 'get');
    const target = ngMocks.stub({ value: 0 }, source);

    ngMocks.stub(source, 'value', 'set');
    source.value = 2;

    expect(ngMocks.stub(source, 'value', 'get')).toBe(get);
    expect(source.value).toBe(2);
    expect(target.value).toBeUndefined();
  });

  it('keeps a copied setter local when the source gains a getter', () => {
    const source = { value: 0 };
    const set = ngMocks.stub(source, 'value', 'set');
    const target = ngMocks.stub({ value: 0 }, source);

    ngMocks.stub(source, 'value', 'get');
    source.value = 1;
    target.value = 2;

    expect(ngMocks.stub(source, 'value', 'set')).toBe(set);
    expect(source.value).toBe(1);
  });

  it('keeps the original setter paired when a second object gains a getter', () => {
    const source = { value: 0 };
    const target = { value: 0 };
    ngMocks.stub(source, 'value', 'get');
    const setter = ngMocks.stub(source, 'value', 'set');
    source.value = 1;
    ngMocks.stubMember(target, 'value', setter, 'set');
    expect(ngMocks.stub(target, 'value', 'set')).toBe(setter);

    // Completing a new pair must not redirect writes on the source.
    ngMocks.stub(target, 'value', 'get');
    target.value = 2;
    expect(target.value).toBe(2);
    expect(source.value).toBe(1);
    source.value = 3;
    expect(source.value).toBe(3);
    expect(target.value).toBe(2);
  });

  it('keeps a borrowed getter local when a second object gains a setter', () => {
    const source = { value: 0 };
    const target = { value: 0 };
    const getter = ngMocks.stub(source, 'value', 'get');
    ngMocks.stub(source, 'value', 'set');
    source.value = 1;
    ngMocks.stubMember(target, 'value', getter, 'get');
    expect(ngMocks.stub(target, 'value', 'get')).toBe(getter);

    ngMocks.stub(target, 'value', 'set');
    expect(target.value).toBe(1);
    target.value = 2;
    expect(source.value).toBe(1);
    source.value = 3;
    expect(source.value).toBe(3);
    expect(target.value).toBe(2);
  });

  it('keeps the source getter local when a borrowed setter is already in use', () => {
    const source = { value: 0 };
    const target = { value: 0 };
    const setter = ngMocks.stub(source, 'value', 'set');
    ngMocks.stubMember(target, 'value', setter, 'set');

    ngMocks.stub(source, 'value', 'get');
    source.value = 1;
    target.value = 2;
    expect(source.value).toBe(1);
    expect(ngMocks.stub(target, 'value', 'set')).toBe(setter);
  });

  it('keeps a borrowed getter unchanged when the source gains a setter', () => {
    const source = { value: 0 };
    const target = { value: 0 };
    const getter = ngMocks.stub(source, 'value', 'get');
    ngMocks.stubMember(target, 'value', getter, 'get');

    ngMocks.stub(source, 'value', 'set');
    source.value = 1;
    expect(source.value).toBe(1);
    expect(target.value).toBeUndefined();
    expect(ngMocks.stub(target, 'value', 'get')).toBe(getter);
  });

  it('keeps an explicitly reinstalled getter when adding a setter', () => {
    const target = { value: 0 };
    const getter = ngMocks.stub(target, 'value', 'get');
    ngMocks.stubMember(target, 'value', getter, 'get');

    ngMocks.stub(target, 'value', 'set');
    target.value = 1;
    expect(ngMocks.stub(target, 'value', 'get')).toBe(getter);
    expect(target.value).toBe(1);
  });

  it('keeps an explicitly reinstalled setter when adding a getter', () => {
    const target = { value: 0 };
    const setter = ngMocks.stub(target, 'value', 'set');
    ngMocks.stubMember(target, 'value', setter, 'set');

    ngMocks.stub(target, 'value', 'get');
    target.value = 1;
    expect(ngMocks.stub(target, 'value', 'set')).toBe(setter);
    expect(target.value).toBe(1);
  });

  it('keeps the original accessors when stubbing a mock with itself', () => {
    const source = { value: 0 };
    const get = ngMocks.stub(source, 'value', 'get');
    const set = ngMocks.stub(source, 'value', 'set');
    source.value = 1;

    expect(ngMocks.stub(source, source)).toBe(source);
    expect(ngMocks.stub(source, 'value', 'get')).toBe(get);
    expect(ngMocks.stub(source, 'value', 'set')).toBe(set);
    expect(source.value).toBe(1);
  });

  it('isolates generated properties of a callable replacement', () => {
    const source = Object.assign(() => 'original', { value: 0 });
    const replacement = Object.assign(() => 'replacement', {
      value: 0,
    });
    ngMocks.stub(replacement, 'value', 'get');
    ngMocks.stub(replacement, 'value', 'set');
    replacement.value = 1;

    const target = ngMocks.stub(source, replacement);
    expect(target()).toBe('replacement');
    expect(target.value).toBe(1);
    target.value = 2;
    expect(target.value).toBe(2);
    expect(source.value).toBe(0);
    expect(replacement.value).toBe(1);
  });

  it('retrieves a callback installed on a callable replacement', () => {
    const source = Object.assign(() => 'original', {
      read: (): string => 'original',
    });
    const replacement = Object.assign(() => 'replacement', {
      read: (): string => 'replacement',
    });
    const read = () => 'configured';
    ngMocks.stubMember(replacement, 'read', read);

    const target = ngMocks.stub(source, replacement);
    expect(ngMocks.stub(target, 'read')).toBe(read);
    expect(target.read()).toBe('configured');
    expect(source.read()).toBe('original');
  });

  it('keeps explicit accessors with similarly named metadata lazy when copying them', () => {
    let reads = 0;
    const writes: number[] = [];
    const get = Object.assign(
      () => {
        reads += 1;
        return 1;
      },
      { __ngMocksGet: () => undefined },
    );
    const set = Object.assign((value: number) => writes.push(value), {
      __ngMocksSet: () => undefined,
    });
    const source = { value: 0 };
    ngMocks.stubMember(source, 'value', get, 'get');
    ngMocks.stubMember(source, 'value', set, 'set');

    const target = ngMocks.stub({ value: 0 }, source);

    expect(reads).toBe(0);
    expect(ngMocks.stub(target, 'value', 'get')).toBe(get);
    expect(ngMocks.stub(target, 'value', 'set')).toBe(set);
    target.value = 2;
    expect(writes).toEqual([2]);
    expect(target.value).toBe(1);
    expect(reads).toBe(1);
  });

  it('copies explicit accessors without calling or replacing them', () => {
    const source = { value: 0 };
    let reads = 0;
    const writes: number[] = [];
    const get = () => {
      reads += 1;
      return 1;
    };
    const set = (value: number) => writes.push(value);
    // Checking for generated accessors must not invoke marker getters.
    Object.defineProperty(get, '__ngMocksGet', {
      get: () => {
        reads += 1;
        return false;
      },
    });
    ngMocks.stubMember(source, 'value', get, 'get');
    ngMocks.stubMember(source, 'value', set, 'set');

    const target = ngMocks.stub({ value: 0 }, source);
    expect(ngMocks.stub(target, 'value', 'get')).toBe(get);
    expect(ngMocks.stub(target, 'value', 'set')).toBe(set);
    expect(reads).toBe(0);
    expect(writes).toEqual([]);
    target.value = 2;
    expect(writes).toEqual([2]);
    expect(target.value).toBe(1);
    expect(reads).toBe(1);
  });
});
