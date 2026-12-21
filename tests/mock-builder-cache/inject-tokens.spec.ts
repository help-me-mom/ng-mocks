import {
  forwardRef,
  Inject,
  Injectable,
  Optional,
} from '@angular/core';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {
  public readonly label: string = 'real';
}

// View Engine can copy plain objects when it compiles a value provider.
class LocalService {
  public readonly label: string = 'local';
}

/**
 * An empty string in @Inject could make MockBuilder fall back to the reflected parameter type.
 * Check direct and forwarded empty tokens, including an optional parameter.
 * Each consumer gets the supplied value and the unrelated root service stays real.
 */
describe('MockBuilder:explicit injection tokens', () => {
  it('uses an empty token without mocking the reflected parameter type', async () => {
    @Injectable()
    class Consumer {
      public constructor(
        @Inject('') public readonly service: RootService,
      ) {}
    }

    const local = new LocalService();
    await MockBuilder()
      .provide(Consumer)
      .provide({ provide: '', useValue: local });
    expect(ngMocks.get(Consumer).service).toBe(local);
    expect(ngMocks.get(Consumer).service.label).toBe('local');
    expect(isMockOf(ngMocks.get(RootService), RootService)).toBe(
      false,
    );
    expect(ngMocks.get(RootService).label).toBe('real');
  });

  it('keeps a forwarded empty token with an optional parameter', async () => {
    @Injectable()
    class OptionalConsumer {
      public constructor(
        @Optional()
        @Inject(forwardRef(() => ''))
        public readonly service: RootService,
      ) {}
    }

    const local = new LocalService();
    await MockBuilder()
      .provide(OptionalConsumer)
      .provide({ provide: '', useValue: local });
    expect(ngMocks.get(OptionalConsumer).service).toBe(local);
    expect(ngMocks.get(OptionalConsumer).service.label).toBe('local');
    expect(isMockOf(ngMocks.get(RootService), RootService)).toBe(
      false,
    );
    expect(ngMocks.get(RootService).label).toBe('real');
  });
});
