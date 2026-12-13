import { Component, Optional } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

// Like ActivatedRoute, it's not decorated too.
class UndecoratedService {}

class Store {
  public a(): number {
    return 1;
  }

  public b(): number {
    return 2;
  }
}

describe('issue-2845:partial mock', () => {
  it('provides methods on the generated undecorated mock', async () => {
    await MockBuilder().mock(Store);
    expect(ngMocks.get(Store).b()).toBeUndefined();
  });

  it('extends the generated undecorated mock with a partial shape', async () => {
    const shape = { a: () => 5 };
    await MockBuilder().mock(Store, shape, { precise: false });
    const service = ngMocks.get(Store);
    expect(service.a()).toBe(5);
    expect(shape).not.toBe(service);
    expect(service.b()).toBeUndefined();
  });

  it('returns the supplied undecorated mock when precise', async () => {
    const shape = { a: () => 5 };
    await MockBuilder().mock(Store, shape, { precise: true });
    expect(shape).toBe(ngMocks.get(Store));
  });
});

@Component({
  selector: 'target-2845',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `{{ service ? 'provided' : 'missing' }}`,
})
class TargetComponent {
  constructor(
    @Optional() public readonly service: UndecoratedService,
  ) {}
}

// @see https://github.com/help-me-mom/ng-mocks/issues/2845
// MockBuilder should add undecorated classes, such as ActivatedRoute, to providers.
describe('issue-2845', () => {
  beforeEach(() =>
    MockBuilder(TargetComponent).mock(UndecoratedService),
  );

  it('provides UndecoratedService', () => {
    const fixture = MockRender(TargetComponent);

    expect(ngMocks.formatText(fixture)).toEqual('provided');
  });
});
