import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');
const ORDER = new InjectionToken<string[]>('order');

class Service {}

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

  it('registers each occurrence of a direct recipe in TestBed', () => {
    const label = { provide: LABEL, useValue: 'last' };
    const entry = { provide: ORDER, useValue: 'entry', multi: true };
    TestBed.configureTestingModule({
      imports: [FirstModule],
      providers: [
        Service,
        label,
        entry,
        { provide: Service, useValue: 'middle' },
        { provide: LABEL, useValue: 'middle' },
        { provide: ORDER, useValue: 'middle', multi: true },
        Service,
        label,
        entry,
      ],
    });

    expect(ngMocks.get(Service) instanceof Service).toBe(true);
    expect(ngMocks.get(LABEL)).toBe('last');
    expect(ngMocks.get(ORDER)).toEqual([
      'first',
      'entry',
      'middle',
      'entry',
    ]);
  });

  it('retains the last override and repeated multi entries in guts', () => {
    const label = { provide: LABEL, useValue: 'last' };
    const entry = { provide: ORDER, useValue: 'entry', multi: true };
    // The same recipe objects recur after a different provider for each token.
    TestBed.configureTestingModule(
      ngMocks.guts(
        [Service, LABEL, ORDER],
        [
          FirstModule,
          Service,
          label,
          entry,
          { provide: Service, useValue: 'middle' },
          { provide: LABEL, useValue: 'middle' },
          { provide: ORDER, useValue: 'middle', multi: true },
          Service,
          label,
          entry,
        ],
      ),
    );

    expect(ngMocks.get(Service) instanceof Service).toBe(true);
    expect(ngMocks.get(LABEL)).toBe('last');
    expect(ngMocks.get(ORDER)).toEqual([
      'first',
      'entry',
      'middle',
      'entry',
    ]);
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
