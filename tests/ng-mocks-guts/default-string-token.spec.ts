import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

/**
 * A bare string token passed to ngMocks.guts could lose its configured default mock.
 * Empty tokens must work too, and an explicit TestBed provider must keep its value.
 */
describe('ng-mocks-guts:default string token', () => {
  const token = 'API-URL';

  afterEach(() => {
    ngMocks.defaultMock(token);
    ngMocks.defaultMock('');
  });

  it('provides a default mock for a requested string token', () => {
    ngMocks.defaultMock(token, () => 'mock');
    TestBed.configureTestingModule(ngMocks.guts(null, token));
    expect(ngMocks.get(token)).toBe('mock');
  });

  it('provides a default mock for the empty string token', () => {
    ngMocks.defaultMock('', () => 'empty');
    TestBed.configureTestingModule(ngMocks.guts(null, ''));
    expect(ngMocks.get('')).toBe('empty');
  });

  it('keeps a configured provider ahead of a default mock', () => {
    ngMocks.defaultMock(token, () => 'mock');
    TestBed.configureTestingModule({
      providers: [{ provide: token, useValue: 'configured' }],
    });
    TestBed.configureTestingModule(ngMocks.guts(null, token));
    expect(ngMocks.get(token)).toBe('configured');
  });
});
