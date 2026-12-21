import {
  Component,
  Inject,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockProvider,
  MockRender,
  MockService,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

/**
 * Track a module service first requested by a component provider.
 * Check that rendering a service and reusing it leaves unrelated data alone.
 */
describe('ngMocks.faster:customizations:component provider', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a module service first requested by a component provider', async () => {
    const label = new InjectionToken<string>('label');
    @Component({
      selector: 'target-service-label',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [MockProvider(label)],
    })
    class HostComponent {
      public constructor(@Inject(label) public value: string) {}
    }

    MockInstance(
      label,
      () => ngMocks.get(TargetService).read() || 'empty',
    );
    const builder = MockBuilder(HostComponent).provide({
      provide: TargetService,
      useFactory: () => MockService(TargetService),
    });
    try {
      const compiled = await builder;
      expect(
        TestBed.createComponent(HostComponent).componentInstance
          .value,
      ).toBe('empty');
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      MockInstance(label);
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:service render point', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('leaves service data alone when creating a render point', async () => {
    let reads = 0;
    @Injectable()
    class Service {
      public readonly options = new Proxy(
        {},
        {
          ownKeys: () => {
            reads += 1;
            return [];
          },
        },
      );
    }

    const builder = MockBuilder(Service);
    await builder;
    const point = MockRender(Service).point;
    expect(reads).toBe(0);
    // Passing the service to the matcher enumerates its options.
    expect(point.componentInstance === ngMocks.get(Service)).toBe(
      true,
    );

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(Service) === point.componentInstance).toBe(
      true,
    );
    expect(reads).toBe(0);
  });
});
