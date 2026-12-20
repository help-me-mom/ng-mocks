import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const MULTI = new InjectionToken<string[]>('multi');

@NgModule({
  providers: [{ provide: MULTI, multi: true, useValue: 'shared' }],
})
class SharedModule {}

@Component({
  standalone: true,
  imports: [SharedModule],
  template: '',
})
class ConsumerComponent {}

/**
 * A direct module import could register twice when a standalone component imported it too.
 * The tests count registrations for kept and mocked components and follow imports that TestBed
 * adds to or removes from the kept component.
 */
describe('ng-mocks-guts:standalone shared import', () => {
  it('registers a direct module once when a standalone mock imports it', () => {
    const imports = [SharedModule, ConsumerComponent];
    TestBed.configureTestingModule({ imports });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(ngMocks.guts(MULTI, imports));
    expect(ngMocks.get(MULTI)).toEqual(native);
  });

  it('shares a direct module with a kept standalone component', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, ConsumerComponent], SharedModule),
    );
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });

  it('registers a module added to a kept standalone component once', () => {
    @Component({ standalone: true, template: '' })
    class TargetComponent {}

    TestBed.overrideComponent(TargetComponent, {
      add: { imports: [SharedModule] },
    });
    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, TargetComponent], SharedModule),
    );
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });

  it('leaves a removed import out of the kept component', () => {
    TestBed.overrideComponent(ConsumerComponent, {
      remove: { imports: [SharedModule] },
    });

    // The standalone import was removed, so the bare module can still be unpacked.
    const metadata = ngMocks.guts(
      [MULTI, ConsumerComponent],
      SharedModule,
    );
    expect(metadata.imports).toEqual([ConsumerComponent]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['shared']);
  });
});
