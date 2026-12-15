import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {}

@NgModule({ providers: [{ provide: '', useValue: 'real' }] })
class TargetModule {}

describe('ng-mocks-guts:string tokens', () => {
  it('keeps the value of an empty string token', () => {
    TestBed.configureTestingModule(ngMocks.guts('', TargetModule));

    expect(ngMocks.get('')).toBe('real');
  });

  it('excludes an empty string token from the module providers', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(undefined, TargetModule, ''),
    );

    expect(() => ngMocks.get('')).toThrow();
  });

  it('adds a fallback provider only for the kept service', () => {
    const metadata = ngMocks.guts(['API-URL', TargetService]);
    expect(metadata.providers).toEqual([TargetService]);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(TargetService) instanceof TargetService).toBe(
      true,
    );
    expect(() => ngMocks.get('API-URL')).toThrow();
  });

  it('keeps recipes without registering bare tokens as classes', () => {
    const url = new InjectionToken<string>('url');
    const first = { provide: 'API-URL', useValue: 'first' };
    const second = { provide: url, useValue: 'second' };
    const metadata = ngMocks.guts(
      ['API-URL', url],
      ['API-URL', url, first, second],
    );

    expect(metadata.providers).toEqual([first, second]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get('API-URL')).toBe('first');
    expect(ngMocks.get(url)).toBe('second');
  });
});
