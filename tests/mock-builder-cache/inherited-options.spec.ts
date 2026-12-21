import { Component, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {}

@Component({
  selector: 'options-child',
  standalone: true,
  template: 'child',
})
class ChildComponent {}

@Component({
  host: { 'data-cache': 'inherited-options' },
  imports: [ChildComponent],
  standalone: true,
  template: '<options-child></options-child>',
})
class TargetComponent {
  public constructor(public readonly service: RootService) {}
}

class Options {
  public get shallow() {
    return true;
  }
}

/**
 * An inherited option could affect the built module without changing its cache key.
 * Check that each build reads the current options once for both decisions.
 */
describe('MockBuilder:inherited options', () => {
  afterEach(() => {
    ngMocks.defaultConfig(TargetComponent);
    ngMocks.reset();
  });

  it('uses the inherited shallow option on the first build', async () => {
    await MockBuilder().keep(TargetComponent, new Options());

    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('rebuilds when the inherited default is removed', async () => {
    ngMocks.defaultConfig(TargetComponent, new Options());
    const builder = MockBuilder().keep(TargetComponent);
    builder.build();
    ngMocks.defaultConfig(TargetComponent);
    await builder;

    const fixture = MockRender(TargetComponent);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });

  it('uses the same default for cache comparison and dependency discovery', async () => {
    let reads = 0;
    ngMocks.defaultConfig(TargetComponent, {
      get shallow() {
        reads += 1;
        return reads === 1;
      },
    });
    const builder = MockBuilder().keep(TargetComponent);
    builder.build();
    expect(reads).toBe(1);
    await builder;
    expect(reads).toBe(2);
    expect(ngMocks.formatText(MockRender(TargetComponent))).toBe(
      'child',
    );
  });

  it('uses the current root policy from a class getter', async () => {
    class RootOptions {
      public policy: 'keep' | 'mock' = 'keep';

      public get rootDependencies() {
        return this.policy;
      }
    }
    const options = new RootOptions();
    const builder = MockBuilder().keep(TargetComponent, options);
    await builder;
    expect(
      isMockOf(
        MockRender(TargetComponent).point.componentInstance.service,
        RootService,
      ),
    ).toBe(false);
    TestBed.resetTestingModule();

    options.policy = 'mock';
    await builder;
    expect(
      isMockOf(
        MockRender(TargetComponent).point.componentInstance.service,
        RootService,
      ),
    ).toBe(true);
  });

  it('reads the local option once per build for both the cache and the module', () => {
    let reads = 0;
    const builder = MockBuilder().keep(TargetComponent, {
      get shallow() {
        reads += 1;
        return true;
      },
    });
    const first = builder.build();
    expect(reads).toBe(1);
    const second = builder.build();
    expect(second.providers![0]).toBe(first.providers![0]);
    expect(reads).toBe(2);
    TestBed.configureTestingModule(second);
    expect(ngMocks.formatText(MockRender(TargetComponent))).toBe('');
  });
});
