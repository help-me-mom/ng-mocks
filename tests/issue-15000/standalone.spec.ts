import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const CONFIG = new InjectionToken<string>('config');
const MULTI = new InjectionToken<string[]>('multi');

@NgModule({
  providers: [
    { provide: CONFIG, useValue: 'child' },
    { provide: MULTI, useValue: 'child', multi: true },
  ],
})
class ChildModule {}

@NgModule({
  providers: [
    { provide: CONFIG, useValue: 'outer' },
    { provide: MULTI, useValue: 'outer', multi: true },
  ],
})
class OuterModule {}

@Component({
  selector: 'standalone-15000',
  standalone: true,
  imports: [ChildModule],
  template: '',
})
class TargetComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15000
describe('issue-15000:standalone', () => {
  it('keeps a module after a standalone dependency', async () => {
    await MockBuilder().keep(TargetComponent).keep(OuterModule);
    expect(ngMocks.get(CONFIG)).toBe('outer');
    expect(ngMocks.get(MULTI)).toEqual(['child', 'outer']);
  });

  it('keeps a standalone dependency after a module', async () => {
    await MockBuilder().keep(OuterModule).keep(TargetComponent);
    expect(ngMocks.get(CONFIG)).toBe('child');
    expect(ngMocks.get(MULTI)).toEqual(['outer', 'child']);
  });

  it('uses the first position of a repeated standalone import in Angular', () => {
    TestBed.configureTestingModule({
      imports: [TargetComponent, OuterModule, TargetComponent],
    });
    expect(ngMocks.get(CONFIG)).toBe('outer');
    expect(ngMocks.get(MULTI)).toEqual(['child', 'outer']);
  });

  it('uses the first position of a repeated standalone import in MockBuilder', async () => {
    await MockBuilder()
      .keep(TargetComponent)
      .keep(OuterModule)
      .keep(TargetComponent);
    expect(ngMocks.get(CONFIG)).toBe('outer');
    expect(ngMocks.get(MULTI)).toEqual(['child', 'outer']);
  });

  it('imports a kept standalone component through guts', () => {
    TestBed.configureTestingModule(ngMocks.guts(TargetComponent));
    const fixture = MockRender(
      '<standalone-15000></standalone-15000>',
    );
    const target = ngMocks.findInstance(fixture, TargetComponent);
    expect(isMockOf(target, TargetComponent)).toBe(false);
  });

  it('imports a mocked standalone component through guts', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, TargetComponent),
    );
    const fixture = MockRender(
      '<standalone-15000></standalone-15000>',
    );
    const target = ngMocks.findInstance(fixture, TargetComponent);
    expect(isMockOf(target, TargetComponent)).toBe(true);
  });
});
