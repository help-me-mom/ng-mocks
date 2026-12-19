import { Component, Directive, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockDirective, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class TargetService {}

@Directive({
  selector: '[child]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective {}

@Directive({
  selector: '[child]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [TargetService],
})
class ScopedDirective {
  public constructor(public service: TargetService) {}
}

@Component({
  selector: 'target-local-service',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<span child></span>',
})
class TargetComponent {
  public constructor(public service: TargetService) {}
}

describe('ng-mocks-global-mock:local service', () => {
  afterEach(() => ngMocks.globalWipe(TargetService));

  it('keeps a local directive provider separate from the root mock', () => {
    ngMocks.globalMock(TargetService);
    TestBed.configureTestingModule({
      declarations: [TargetComponent, ScopedDirective],
    });

    const target = TestBed.createComponent(TargetComponent);
    const child = ngMocks.findInstance(target, ScopedDirective);
    expect(isMockOf(ngMocks.get(TargetService), TargetService)).toBe(
      true,
    );
    expect(target.componentInstance.service).toBe(
      ngMocks.get(TargetService),
    );
    expect(child.service).not.toBe(target.componentInstance.service);
    expect(isMockOf(child.service, TargetService)).toBe(false);
  });

  it('keeps a root mock across repeated configurations', () => {
    ngMocks.globalMock(TargetService);
    TestBed.configureTestingModule({});
    TestBed.configureTestingModule({});
    TestBed.configureTestingModule({});

    expect(isMockOf(ngMocks.get(TargetService), TargetService)).toBe(
      true,
    );
  });

  it('keeps the root mock when reusing the same configuration after reset', () => {
    ngMocks.globalMock(TargetService);
    const config = {
      declarations: [TargetComponent, ScopedDirective],
    };
    TestBed.configureTestingModule(config);
    const first = ngMocks.get(TargetService);
    expect(isMockOf(first, TargetService)).toBe(true);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(config);
    const next = ngMocks.get(TargetService);
    expect(isMockOf(next, TargetService)).toBe(true);
    expect(next).not.toBe(first);
  });

  it('can add a global mock after the initial setup', () => {
    ngMocks.globalKeep(ChildDirective);
    try {
      TestBed.configureTestingModule({});
    } finally {
      ngMocks.globalWipe(ChildDirective);
    }
    ngMocks.globalMock(TargetService);
    TestBed.configureTestingModule({});

    expect(isMockOf(ngMocks.get(TargetService), TargetService)).toBe(
      true,
    );
  });

  it('lets a later test setup supply the root service', () => {
    ngMocks.globalMock(TargetService);
    TestBed.configureTestingModule({});
    const supplied = new TargetService();
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
      providers: [{ provide: TargetService, useValue: supplied }],
    });

    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.service).toBe(supplied);
    expect(ngMocks.get(TargetService)).toBe(supplied);
  });

  it('preserves an explicit Angular provider override', () => {
    ngMocks.globalMock(TargetService);
    const supplied = new TargetService();
    TestBed.overrideProvider(TargetService, { useValue: supplied });
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
    });

    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.service).toBe(supplied);
  });

  it('uses the supplied root service when a child is mocked', () => {
    ngMocks.globalMock(TargetService);
    const service = new TargetService();
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
      providers: [{ provide: TargetService, useValue: service }],
    });

    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.service).toBe(service);
    expect(ngMocks.get(TargetService)).toBe(service);
  });
});
