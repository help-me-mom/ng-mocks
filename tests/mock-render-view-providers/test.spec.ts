import { Component, Injectable } from '@angular/core';

import {
  MockBuilder,
  MockProvider,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public name = 'real';
}

@Component({
  selector: 'target-mock-render-view-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ service.name }}',
})
class TargetComponent {
  public constructor(public readonly service: TargetService) {}
}

describe('MockRender.viewProviders', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('throws without the service', () => {
    try {
      MockRender(TargetComponent);
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toMatch(
        new RegExp(
          `No provider( found)? for \`?${TargetService.name}\`?`,
        ),
      );
    }
  });

  it('providers services via viewProviders', () => {
    expect(() =>
      MockRender(TargetComponent, null, {
        viewProviders: [
          MockProvider(TargetService, {
            name: 'mock',
          }),
        ],
      }),
    ).not.toThrow();
  });

  it('reads the provider lists once for the cache key and wrapper', () => {
    let reads = 0;
    let viewReads = 0;
    const first = {
      provide: TargetService,
      useValue: { name: 'first' },
    };
    const second = {
      provide: TargetService,
      useValue: { name: 'second' },
    };
    const original = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      get providers() {
        reads += 1;
        return reads === 1 ? [first] : [second];
      },
      get viewProviders() {
        viewReads += 1;
        return [];
      },
    });
    const reused = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      providers: [first],
      viewProviders: [],
    });

    expect(reads).toBe(1);
    expect(viewReads).toBe(1);
    expect(reused.declaration).toBe(original.declaration);
    expect(ngMocks.formatText(reused())).toBe('first');
  });

  it('retains the cached providers when the caller replaces an entry', () => {
    const first = {
      provide: TargetService,
      useValue: { name: 'first' },
    };
    const providers = [first];
    const original = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      providers,
    });

    // Change the caller's list before Angular compiles the cached wrapper.
    providers[0] = {
      provide: TargetService,
      useValue: { name: 'second' },
    };
    const reused = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      providers: [first],
    });

    expect(reused.declaration).toBe(original.declaration);
    expect(ngMocks.formatText(reused())).toBe('first');
  });

  it('retains the cached view providers when the caller extends the list', () => {
    const first = {
      provide: TargetService,
      useValue: { name: 'first' },
    };
    const viewProviders = [first];
    const original = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      viewProviders,
    });

    // Angular would select the last provider if the wrapper shared this list.
    viewProviders.push({
      provide: TargetService,
      useValue: { name: 'second' },
    });
    const reused = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      viewProviders: [first],
    });

    expect(reused.declaration).toBe(original.declaration);
    expect(ngMocks.formatText(reused())).toBe('first');
  });
});
