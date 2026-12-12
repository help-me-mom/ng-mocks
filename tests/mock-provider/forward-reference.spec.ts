import { forwardRef, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockInstance,
  MockProvider,
  MockProviders,
  ngMocks,
} from 'ng-mocks';

class Service {
  public read(): string {
    return 'real';
  }
}

const REF = forwardRef(() => Service);
const OPTIONS = new InjectionToken<{ name: string }>('options');

describe('MockProvider:forward reference', () => {
  MockInstance.scope();
  afterEach(() => {
    ngMocks.defaultMock(Service);
    ngMocks.defaultMock(OPTIONS);
  });

  it('uses the default registered on the same reference', () => {
    ngMocks.defaultMock(REF, () => ({ read: () => 'default' }));
    TestBed.configureTestingModule({
      providers: [MockProvider(REF)],
    });

    expect(ngMocks.get(Service).read()).toBe('default');
  });

  it('waits for the class before creating the mock', () => {
    const providers = MockProviders(forwardRef(() => LateService));
    class LateService extends Service {}
    TestBed.configureTestingModule({ providers });

    expect(ngMocks.get(LateService).read()).toBeUndefined();
  });

  it('applies customizations registered on the resolved class', () => {
    MockInstance(Service, 'read', () => 'custom');
    TestBed.configureTestingModule({
      providers: [MockProvider(REF)],
    });

    expect(ngMocks.get(Service).read()).toBe('custom');
  });

  it('uses the same instance key for a forward reference and its class', () => {
    MockInstance(REF, () => ({ read: () => 'custom' }));
    TestBed.configureTestingModule({
      providers: [MockProvider(Service)],
    });

    expect(ngMocks.get(Service).read()).toBe('custom');
  });

  it('replaces a token value without mutating its default', () => {
    const original = { name: 'default' };
    const supplied = { name: 'local' };
    ngMocks.defaultMock(OPTIONS, () => original);
    TestBed.configureTestingModule({
      providers: [
        MockProvider(
          forwardRef(() => OPTIONS),
          supplied,
        ),
      ],
    });

    expect(ngMocks.get(OPTIONS)).toBe(supplied);
    expect(original.name).toBe('default');
  });
});
