import { ngMocks } from 'ng-mocks';

/**
 * Converting a symbol during console interception could obscure the warning.
 * Check that the thrown error preserves the original message and its source.
 */
describe('ng-mocks-throw-on-console:symbol', () => {
  ngMocks.throwOnConsole();

  it('keeps the warning and its source when logging a symbol', () => {
    let caught:
      (Error & { ngMocksConsoleCatch?: string }) | undefined;
    try {
      console.warn('Missing token', Symbol('client'));
    } catch (error) {
      if (error instanceof Error) {
        caught = error;
      }
    }
    expect(caught && caught.message).toBe(
      'Missing token Symbol(client)',
    );
    expect(caught && caught.ngMocksConsoleCatch).toBe('warn');
  });

  it('preserves empty segments and the error source around symbol values', () => {
    let caught:
      (Error & { ngMocksConsoleCatch?: string }) | undefined;
    try {
      console.error(
        Symbol('first'),
        undefined,
        null,
        Symbol('second'),
      );
    } catch (error) {
      if (error instanceof Error) {
        caught = error;
      }
    }
    expect(caught && caught.message).toBe(
      'Symbol(first)   Symbol(second)',
    );
    expect(caught && caught.ngMocksConsoleCatch).toBe('error');
  });

  it('keeps the warning and source for an array of symbol keys', () => {
    const keys = [Symbol('client'), Symbol('region')];
    let caught:
      (Error & { ngMocksConsoleCatch?: string }) | undefined;
    try {
      console.warn('Missing tokens', keys);
    } catch (error) {
      if (error instanceof Error) {
        caught = error;
      }
    }
    expect(caught && caught.message).toBe(
      'Missing tokens Symbol(client),Symbol(region)',
    );
    expect(caught && caught.ngMocksConsoleCatch).toBe('warn');
    expect(typeof keys[0]).toBe('symbol');
  });

  it('keeps the error source for a dictionary without a string conversion', () => {
    const values: object = Object.create(null);
    let caught:
      (Error & { ngMocksConsoleCatch?: string }) | undefined;
    try {
      console.error('Invalid values', values);
    } catch (error) {
      if (error instanceof Error) {
        caught = error;
      }
    }
    expect(caught && caught.message).toBe(
      'Invalid values [object Object]',
    );
    expect(caught && caught.ngMocksConsoleCatch).toBe('error');
  });

  it('preserves array separators, repeated references and custom formatting', () => {
    const group = ['first', undefined, 'last'];
    const values: object[] = [group, group];
    values.push(values);
    const custom = ['other'];
    custom.toString = () => 'custom';

    expect(() => console.warn(values, custom)).toThrow(
      new Error('first,,last,first,,last, custom'),
    );
  });

  it('respects the primitive conversion of a formatted array', () => {
    const roles = Object.assign(['editor'], {
      [Symbol.toPrimitive]: () => 'roles',
    });

    expect(() => console.warn('Invalid', roles)).toThrow(
      new Error('Invalid roles'),
    );
  });
});
