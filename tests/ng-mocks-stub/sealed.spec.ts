import { ngMocks } from 'ng-mocks';

describe('ng-mocks-stub:sealed members', () => {
  it('stubs a writable method without changing its descriptor flags', () => {
    let calls = 0;
    const service = Object.seal({ read: () => ++calls });
    const stub = ngMocks.stub(service, 'read');

    expect(service.read()).toBeUndefined();
    expect(service.read).toBe(stub);
    expect(calls).toBe(0);
    expect(Object.isSealed(service)).toBe(true);
  });

  it('copies a partial into a sealed service', () => {
    const service = Object.seal({
      read: (): string => 'real',
      count: 1,
    });
    const read = () => 'fake';
    ngMocks.stub(service, { read, count: 0 });

    expect(service.read()).toBe('fake');
    expect(service.count).toBe(0);
    expect(ngMocks.stub(service, 'read')).toBe(read);
    expect(Object.isSealed(service)).toBe(true);
  });

  it('replaces a sealed method with an explicit stub', () => {
    const service = Object.seal({ read: (): string => 'real' });
    const read = () => 'fake';
    ngMocks.stubMember(service, 'read', read);

    expect(service.read()).toBe('fake');
    expect(ngMocks.stub(service, 'read')).toBe(read);
    expect(Object.isSealed(service)).toBe(true);
  });
});
