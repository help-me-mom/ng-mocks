import { Component, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRenderFactory, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {}

@Component({
  selector: 'configured-component',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  public constructor(public readonly service: TargetService) {}
}

describe('mock-render-factory:configureTestBed', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
      providers: [TargetService],
    }),
  );

  it('registers the wrapper before injection when explicitly configured', () => {
    const render = MockRenderFactory(TargetComponent, [], {
      configureTestBed: true,
    });
    const service = ngMocks.get(TargetService);

    expect(render().point.componentInstance.service).toBe(service);
    expect(ngMocks.get(TargetService)).toBe(service);
  });

  it('preserves the service when the caller registers the wrapper manually', () => {
    const render = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
    });
    render.configureTestBed();
    const service = ngMocks.get(TargetService);

    expect(render().point.componentInstance.service).toBe(service);
    expect(ngMocks.get(TargetService)).toBe(service);
  });
});
