import { ngMocks } from 'ng-mocks';

/**
 * Console errors used an array's iterator even when its string conversion used all indices.
 * Preserve the complete message without running an unrelated custom iterator.
 */
describe('ng-mocks-throw-on-console:array conversion', () => {
  ngMocks.throwOnConsole();

  it('uses the same elements as the default array conversion', () => {
    let calls = 0;
    const roles = Object.assign(['admin', 'guest'], {
      [Symbol.iterator]: () => {
        calls += 1;
        return ['guest'][Symbol.iterator]();
      },
    });
    expect(() => console.warn('Invalid roles', roles)).toThrow(
      new Error('Invalid roles admin,guest'),
    );
    expect(calls).toBe(0);
  });
});
