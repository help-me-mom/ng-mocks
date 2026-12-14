import { Component, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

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

  it('reads the providers once when a new selector requires another wrapper', () => {
    let reads = 0;
    const original = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      get providers() {
        reads += 1;
        const name = reads === 1 ? 'first' : 'second';
        return [{ provide: TargetService, useValue: { name } }];
      },
    });
    TestBed.overrideComponent(TargetComponent, {
      set: { selector: 'renamed-target' },
    });

    const fixture = original();
    expect(fixture.point.nativeElement.localName).toBe(
      'renamed-target',
    );
    expect(ngMocks.formatText(fixture)).toBe('first');
    expect(reads).toBe(1);
  });

  it('retains nested view providers when the selector changes before rendering', () => {
    const group = [
      { provide: TargetService, useValue: { name: 'first' } },
    ];
    const original = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      viewProviders: [group],
    });

    // Rebuilding the template must keep the original provider list.
    group.push({
      provide: TargetService,
      useValue: { name: 'second' },
    });
    TestBed.overrideComponent(TargetComponent, {
      set: { selector: 'renamed-target' },
    });

    const fixture = original();
    expect(fixture.point.nativeElement.localName).toBe(
      'renamed-target',
    );
    expect(ngMocks.formatText(fixture)).toBe('first');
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

  it('keeps provider getters lazy while copying nested lists', () => {
    let reads = 0;
    const recipe = {
      provide: TargetService,
      useValue: { name: 'first' },
      get ɵproviders() {
        reads += 1;
        return undefined;
      },
    };
    const factory = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
      providers: [[recipe]],
    });

    // Angular can inspect the recipe when it compiles the wrapper.
    expect(reads).toBe(0);
    expect(ngMocks.formatText(factory())).toBe('first');
  });

  it('distinguishes a replacement inside a nested provider list before the first render', () => {
    const first = {
      provide: TargetService,
      useValue: { name: 'first' },
    };
    const group = [first];
    const options = { configureTestBed: false, providers: [group] };
    const original = MockRenderFactory(TargetComponent, [], options);

    group[0] = {
      provide: TargetService,
      useValue: { name: 'second' },
    };
    const current = MockRenderFactory(TargetComponent, [], options);
    expect(current.declaration).not.toBe(original.declaration);

    // Restoring the list must leave the second wrapper's providers intact.
    group[0] = first;
    const reused = MockRenderFactory(TargetComponent, [], options);
    expect(reused.declaration).toBe(original.declaration);
    expect(ngMocks.formatText(current())).toBe('second');
  });

  it('keeps the original view provider when a nested list grows before rendering', () => {
    const group = [
      { provide: TargetService, useValue: { name: 'first' } },
    ];
    const options = {
      configureTestBed: false,
      viewProviders: [group],
    };
    const original = MockRenderFactory(TargetComponent, [], options);

    group.push({
      provide: TargetService,
      useValue: { name: 'second' },
    });
    const current = MockRenderFactory(TargetComponent, [], options);
    const reused = MockRenderFactory(TargetComponent, [], options);
    expect(current.declaration).not.toBe(original.declaration);
    expect(reused.declaration).toBe(current.declaration);
    expect(ngMocks.formatText(original())).toBe('first');
  });
});
