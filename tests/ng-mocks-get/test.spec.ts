import { Component, Injectable, NgModule } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class RootService {}

@Injectable()
class ComponentService {}

@Component({
  selector: 'target-ng-mocks-get',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'target',
  providers: [ComponentService],
})
class TargetComponent {}

@NgModule({
  declarations: [TargetComponent],
  providers: [RootService],
})
class TargetModule {}

describe('ng-mocks-get', () => {
  beforeEach(() => MockBuilder(TargetComponent, TargetModule));

  it('does not invoke a class name getter to report a missing service', () => {
    class MissingService {
      // View Engine stringifies the token during injection, before ngMocks formats its own error.
      public static readonly overriddenName = 'MissingService';
    }
    let reads = 0;
    Object.defineProperty(MissingService, 'name', {
      get: () => {
        reads += 1;
        throw new Error('unreadable');
      },
    });

    expect(() => ngMocks.get(MissingService)).toThrow(
      new Error('Cannot find an instance via ngMocks.get(unknown)'),
    );
    expect(reads).toBe(0);
  });

  it('gets services', () => {
    MockRender(TargetComponent);
    expect(() => ngMocks.get(RootService)).not.toThrow();
    try {
      ngMocks.get(ComponentService);
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        `Cannot find an instance via ngMocks.get(${ComponentService.name})`,
      );
    }
  });
});
