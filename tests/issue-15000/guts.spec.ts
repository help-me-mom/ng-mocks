import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');
const MULTI = new InjectionToken<string[]>('multi');

@NgModule({
  providers: [
    { provide: CONFIG, useValue: 'base' },
    { provide: MULTI, useValue: 'base', multi: true },
  ],
})
class BaseModule {}

@NgModule({})
class OtherModule {}

@NgModule({
  providers: [{ provide: MULTI, useValue: 'other', multi: true }],
})
class OtherBaseModule {}

const first = {
  ngModule: BaseModule,
  providers: [
    { provide: CONFIG, useValue: 'first' },
    { provide: MULTI, useValue: 'first', multi: true },
  ],
};
const middle = {
  ngModule: OtherModule,
  providers: [
    { provide: CONFIG, useValue: 'middle' },
    { provide: MULTI, useValue: 'middle', multi: true },
  ],
};
const aliases = {
  ngModule: OtherModule,
  providers: [
    { provide: CONFIG, useValue: 'configured' },
    { provide: MULTI, useExisting: CONFIG, multi: true },
  ],
};

@NgModule({ imports: [first] })
class ParentModule {}

@NgModule({
  imports: [first],
  providers: [
    { provide: CONFIG, useValue: 'parent' },
    { provide: MULTI, useValue: 'parent', multi: true },
  ],
})
class ConfiguredParentModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:guts', () => {
  it('preserves order in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [BaseModule, first, middle],
    });
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('preserves order with two wrapped modules', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [first, middle]),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('preserves order with an earlier bare module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [BaseModule, first, middle]),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'middle']);
  });

  it('keeps the order when a later module imports the wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [BaseModule, ParentModule]),
    );
    expect(ngMocks.get(CONFIG)).toBe('first');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first']);
  });

  it('resolves a nested wrapper before a later import in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [ParentModule, OtherBaseModule],
    });
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'other']);
  });

  it('resolves a nested wrapper before a later kept import in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [MULTI, OtherBaseModule],
        [ParentModule, OtherBaseModule],
      ),
    );
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'other']);
  });

  it('resolves a nested wrapper before its parent in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [middle, ConfiguredParentModule],
    });
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'first',
      'parent',
      'middle',
    ]);
  });

  it('applies a direct provider after the nested wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [
        { provide: CONFIG, useValue: 'test' },
        ParentModule,
      ]),
    );
    expect(ngMocks.get(CONFIG)).toBe('test');
  });

  it('resolves a nested wrapper before its parent in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([CONFIG, MULTI], [middle, ConfiguredParentModule]),
    );
    expect(ngMocks.get(CONFIG)).toBe('middle');
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'first',
      'parent',
      'middle',
    ]);
  });

  it('keeps the parent override next to an empty wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(
        [CONFIG, MULTI],
        [{ ngModule: OtherModule }, ConfiguredParentModule],
      ),
    );
    expect(ngMocks.get(CONFIG)).toBe('parent');
    expect(ngMocks.get(MULTI)).toEqual(['base', 'first', 'parent']);
  });

  it('excludes providers from the bare module and its nested wrapper', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, [BaseModule, ParentModule], [CONFIG, MULTI]),
    );
    expect(() => ngMocks.get(CONFIG)).toThrow();
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('registers module providers before wrapper providers in TestBed', () => {
    TestBed.configureTestingModule({
      imports: [
        BaseModule,
        first,
        { ...middle, ngModule: OtherBaseModule },
      ],
    });
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'other',
      'first',
      'middle',
    ]);
  });

  it('registers module providers before wrapper providers in guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, [
        BaseModule,
        first,
        { ...middle, ngModule: OtherBaseModule },
      ]),
    );
    expect(ngMocks.get(MULTI)).toEqual([
      'base',
      'other',
      'first',
      'middle',
    ]);
  });

  it('keeps an alias to a retained token in a wrapper', () => {
    TestBed.configureTestingModule(ngMocks.guts(CONFIG, aliases));
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });

  it('keeps an alias to a retained token after an earlier bare module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(CONFIG, [OtherModule, aliases]),
    );
    expect(ngMocks.get(CONFIG)).toBe('configured');
    expect(ngMocks.get(MULTI)).toEqual(['configured']);
  });
});
