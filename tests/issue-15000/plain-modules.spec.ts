import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');
const ORDER = new InjectionToken<string[]>('order');

@NgModule({
  providers: [
    { provide: LABEL, useValue: 'first' },
    { provide: ORDER, useValue: 'first', multi: true },
  ],
})
class FirstModule {}

@NgModule({
  providers: [
    { provide: LABEL, useValue: 'second' },
    { provide: ORDER, useValue: 'second', multi: true },
  ],
})
class SecondModule {}

@NgModule({ imports: [SecondModule] })
class ParentModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:plain modules', () => {
  it('registers imports in order before test providers in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [FirstModule, SecondModule],
      providers: [{ provide: LABEL, useValue: 'test' }],
    });
    expect(ngMocks.get(ORDER)).toEqual(['first', 'second']);
    expect(ngMocks.get(LABEL)).toBe('test');
  });

  it('applies a direct provider after the module even when listed first', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(LABEL, [
        { provide: LABEL, useValue: 'test' },
        FirstModule,
      ]),
    );
    expect(ngMocks.get(LABEL)).toBe('test');
  });

  it('keeps a later module after a destructured one', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [LABEL, ORDER, SecondModule],
        [FirstModule, SecondModule],
      ),
    );
    expect(ngMocks.get(ORDER)).toEqual(['first', 'second']);
    expect(ngMocks.get(LABEL)).toBe('second');
  });

  it('keeps a nested import after an earlier module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([LABEL, ORDER], [FirstModule, ParentModule]),
    );
    expect(ngMocks.get(ORDER)).toEqual(['first', 'second']);
    expect(ngMocks.get(LABEL)).toBe('second');
  });

  it('preserves order when both modules are destructured', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([LABEL, ORDER], [FirstModule, SecondModule]),
    );
    expect(ngMocks.get(ORDER)).toEqual(['first', 'second']);
    expect(ngMocks.get(LABEL)).toBe('second');
  });
});
