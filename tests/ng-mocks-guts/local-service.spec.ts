import { Component, Directive, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public read() {
    return 'real';
  }
}

class Logger {
  public log() {
    return 'logged';
  }
}

@Directive({
  selector: '[editor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [Service],
})
class EditorDirective {
  public constructor(public readonly service: Service) {}
}

@Component({
  selector: 'target-service',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<span editor></span>',
  providers: [Logger],
})
class PageComponent {}

/**
 * A kept directive or component could still inject its real local service despite a requested mock.
 * The tests mock a directive service and a plain component class separately. Each local mock must
 * differ from its root instance and leave the other provider intact.
 */
describe('ng-mocks-guts:local service', () => {
  it('mocks a scoped service on a kept directive', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([PageComponent, EditorDirective], Service),
    );
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    const editor = ngMocks.findInstance(fixture, EditorDirective);
    expect(isMockOf(editor.service, Service)).toBe(true);
    expect(editor.service).not.toBe(ngMocks.get(Service));
    expect(fixture.debugElement.injector.get(Logger).log()).toBe(
      'logged',
    );
  });

  it('mocks a plain class on a kept component', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([PageComponent, EditorDirective], Logger),
    );
    const fixture = TestBed.createComponent(PageComponent);
    fixture.detectChanges();
    const logger = fixture.debugElement.injector.get(Logger);
    // isMockOf checks Angular declarations. Logger has no decorator.
    expect(logger.log).not.toBe(Logger.prototype.log);
    expect(logger.log()).toBeUndefined();
    expect(ngMocks.get(Logger).log()).toBeUndefined();
    expect(logger).not.toBe(ngMocks.get(Logger));
    expect(
      ngMocks.findInstance(fixture, EditorDirective).service.read(),
    ).toBe('real');
  });
});
