import { NgOptimizedImage } from '@angular/common';

import {
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

describe('mock-render-metadata:image-selector', () => {
  // The directive reads the image configuration during construction.
  beforeEach(() =>
    MockBuilder(NgOptimizedImage).keep(NG_MOCKS_ROOT_PROVIDERS),
  );

  it('creates an image for the img[ngSrc] directive', () => {
    // Inspect the host before the first change detection starts loading the image.
    const fixture = MockRender(
      NgOptimizedImage,
      { ngSrc: 'hero.jpg' },
      false,
    );
    expect(fixture.point.nativeElement.tagName).toBe('IMG');
    expect(fixture.point.componentInstance).toBe(
      ngMocks.get(fixture.point, NgOptimizedImage),
    );
  });
});
