import { MockService } from 'ng-mocks';

describe('MockService:bound callback', () => {
  it('mocks a bound callback', () => {
    const callback = (() => 1).bind(null);
    expect(typeof MockService(callback)).toBe('function');
  });

  it('mocks a bound callback with empty parameters metadata', () => {
    const callback = Object.assign((() => 1).bind(null), {
      parameters: undefined,
    });
    expect(typeof MockService(callback)).toBe('function');
  });
});
