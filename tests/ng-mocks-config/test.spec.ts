import { Injectable, NgModule } from '@angular/core';

import { MockBuilder, MockRenderFactory, ngMocks } from 'ng-mocks';

@Injectable()
class MissingService {}

@NgModule({})
class TargetModule {}

describe('ng-mocks-config', () => {
  afterEach(() => {
    ngMocks.config({
      mockRenderCacheSize: null,
      onMockBuilderMissingDependency: null,
    });
    ngMocks.reset();
  });

  it('reads the cache size once and respects zero', () => {
    let reads = 0;
    ngMocks.config({
      get mockRenderCacheSize() {
        reads += 1;
        return 0;
      },
    });

    const first = MockRenderFactory('target').declaration;
    expect(MockRenderFactory('target').declaration).not.toBe(first);
    expect(reads).toBe(1);
  });

  it('reads the missing dependency policy once for all builders', () => {
    let reads = 0;
    ngMocks.config({
      get onMockBuilderMissingDependency(): 'i-know-but-disable' {
        reads += 1;
        return 'i-know-but-disable';
      },
    });

    expect(() =>
      MockBuilder(undefined, TargetModule)
        .keep(MissingService)
        .build(),
    ).not.toThrow();
    expect(reads).toBe(1);
  });
});
