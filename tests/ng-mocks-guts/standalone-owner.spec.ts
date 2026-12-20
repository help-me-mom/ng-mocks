import {
  Component,
  Directive,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockRender, ngMocks } from 'ng-mocks';

const MULTI = new InjectionToken<string[]>('multi');

@Directive({ selector: '[realTarget]', standalone: false })
class RealDirective {
  public read(): string {
    return 'real';
  }
}

@Directive({ selector: '[privateTarget]', standalone: false })
class PrivateDirective {}

@NgModule({
  declarations: [PrivateDirective, RealDirective],
  exports: [RealDirective],
  providers: [{ provide: MULTI, multi: true, useValue: 'owner' }],
})
class OwnerModule {}

@Component({
  selector: 'kept-consumer',
  standalone: true,
  imports: [OwnerModule],
  template: '<div realTarget></div>',
})
class ConsumerComponent {}

/**
 * A directive requested on the host may already belong to a module imported by a standalone child.
 * The tests check exported and private directives in both templates and count the module provider
 * registrations, including when a TestBed override adds the same mock module.
 */
describe('ng-mocks-guts:standalone owner', () => {
  it('uses the same exported declaration on the host and inside the standalone component', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([RealDirective, ConsumerComponent, MULTI]),
    );
    const fixture = MockRender(
      '<div realTarget privateTarget></div><kept-consumer></kept-consumer>',
    );
    const elements = ngMocks.findAll(fixture, 'div');
    expect(ngMocks.get(elements[0], RealDirective).read()).toBe(
      'real',
    );
    expect(ngMocks.get(elements[1], RealDirective).read()).toBe(
      'real',
    );
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.get(MULTI)).toEqual(['owner']);
  });

  it('exposes an explicit private declaration of a standalone import only once', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([PrivateDirective, ConsumerComponent, MULTI]),
    );
    const fixture = MockRender(
      '<div privateTarget></div><kept-consumer></kept-consumer>',
    );
    expect(
      ngMocks.findInstances(fixture, PrivateDirective).length,
    ).toBe(1);
    expect(ngMocks.findInstance(fixture, RealDirective).read()).toBe(
      'real',
    );
    expect(ngMocks.get(MULTI)).toEqual(['owner']);
  });

  it('retains the selected exports when TestBed adds the same mock module to a standalone component', () => {
    @NgModule({ imports: [OwnerModule] })
    class MiddleModule {}
    @Component({
      selector: 'late-consumer',
      standalone: true,
      template: '<div realTarget></div>',
    })
    class LateComponent {}

    TestBed.overrideComponent(LateComponent, {
      add: { imports: [OwnerModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts(
        [LateComponent, MULTI],
        [MiddleModule, PrivateDirective],
      ),
    );
    const fixture = MockRender(
      '<div privateTarget></div><late-consumer></late-consumer>',
    );
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, PrivateDirective),
        PrivateDirective,
      ),
    ).toBe(true);
    expect(ngMocks.get(MULTI)).toEqual(['owner']);
  });
});
