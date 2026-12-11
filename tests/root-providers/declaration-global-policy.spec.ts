import { Component, inject, Injectable } from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class ChildService {
  public readonly value = 'child';
}

@Injectable({ providedIn: 'root' })
class ExplicitService {
  public readonly value = 'explicit';
}

@Injectable({ providedIn: 'root' })
class ParentService {
  public readonly value = 'parent';
}

@Component({ selector: 'child-test', template: '', standalone: true })
class ChildComponent {
  public readonly child = inject(ChildService);
  public readonly explicit = inject(ExplicitService);
}

@Component({
  selector: 'parent-test',
  imports: [ChildComponent],
  template: '<child-test></child-test>',
  standalone: true,
})
class ParentComponent {
  public readonly parent = inject(ParentService);
}

describe('root-providers:declaration-global-policy', () => {
  afterEach(() => ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS));

  it('mocks the child dependencies under a global root keep and preserves an explicitly kept service', async () => {
    ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
    await MockBuilder(ParentComponent)
      .keep(ChildComponent, { rootDependencies: 'mock' })
      .keep(ExplicitService);

    const fixture = MockRender(ParentComponent);
    const child = ngMocks.findInstance(fixture, ChildComponent);

    expect(fixture.point.componentInstance.parent.value).toBe(
      'parent',
    );
    expect(isMockOf(child.child, ChildService)).toBe(true);
    expect(child.explicit.value).toBe('explicit');
  });

  it('keeps the child dependencies under a global root mock and preserves an explicitly mocked service', async () => {
    ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
    await MockBuilder(ParentComponent)
      .keep(ChildComponent, { rootDependencies: 'keep' })
      .mock(ExplicitService);

    const fixture = MockRender(ParentComponent);
    const child = ngMocks.findInstance(fixture, ChildComponent);

    expect(
      isMockOf(fixture.point.componentInstance.parent, ParentService),
    ).toBe(true);
    expect(child.child.value).toBe('child');
    expect(isMockOf(child.explicit, ExplicitService)).toBe(true);
  });
});
