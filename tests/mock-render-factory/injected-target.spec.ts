import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Injectable()
class TargetService {
  public name = 'initial';
}

describe('mock-render-factory:injected target', () => {
  it('renders the local token without invoking its TestBed factory', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LABEL,
          useFactory: () => {
            calls += 1;
            return 'root';
          },
        },
      ],
    });
    const fixture = MockRender(LABEL, null, {
      providers: [{ provide: LABEL, useValue: 'local' }],
    });

    expect(fixture.debugElement.injector.get(LABEL)).toBe('local');
    expect(fixture.point.componentInstance).toBe('local');
    expect(calls).toBe(0);
    expect(ngMocks.get(LABEL)).toBe('root');
    expect(calls).toBe(1);
  });

  it('renders a token registered only on the wrapper', () => {
    const fixture = MockRender(LABEL, null, {
      providers: [{ provide: LABEL, useValue: '' }],
    });

    expect(fixture.point.componentInstance).toBe('');
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('applies parameters to the service from viewProviders', () => {
    TestBed.configureTestingModule({ providers: [TargetService] });
    const render = MockRenderFactory(TargetService, ['name'], {
      viewProviders: [TargetService],
    });
    const fixture = render({ name: 'local' });
    const service = fixture.debugElement.injector.get(TargetService);

    expect(fixture.point.componentInstance).toBe(service);
    expect(service.name).toBe('local');
    expect(ngMocks.get(TargetService).name).toBe('initial');
  });

  it('falls back to the TestBed service when the wrapper supplies another token', () => {
    TestBed.configureTestingModule({ providers: [TargetService] });
    const fixture = MockRender(TargetService, null, {
      providers: [{ provide: LABEL, useValue: 'other' }],
    });

    expect(fixture.point.componentInstance).toBe(
      ngMocks.get(TargetService),
    );
    expect(fixture.debugElement.injector.get(LABEL)).toBe('other');
  });
});
