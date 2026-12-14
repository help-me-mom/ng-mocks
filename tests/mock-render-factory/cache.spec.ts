import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-mock-render-factory-cache',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'target',
})
class TargetComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/572
describe('mock-render-factory:cache', () => {
  beforeEach(() => {
    ngMocks.reset();
    ngMocks.config({ mockRenderCacheSize: 2 });
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
  });

  afterEach(() => {
    ngMocks.config({ mockRenderCacheSize: null });
    ngMocks.reset();
  });

  it('stops sharing cached wrappers when the cache is disabled', () => {
    const render = MockRenderFactory(TargetComponent);
    const first = render.declaration;
    expect(MockRenderFactory(TargetComponent).declaration).toBe(
      first,
    );

    ngMocks.config({ mockRenderCacheSize: 0 });
    const second = MockRenderFactory(TargetComponent).declaration;
    expect(second).not.toBe(first);
    expect(MockRenderFactory(TargetComponent).declaration).not.toBe(
      second,
    );

    expect(ngMocks.formatText(render())).toBe('target');
    expect(render.declaration).toBe(first);
  });

  it('retains the newest wrapper when the cache shrinks', () => {
    const render = MockRenderFactory(TargetComponent);
    const first = render.declaration;
    const newest = MockRenderFactory('newest').declaration;

    ngMocks.config({ mockRenderCacheSize: 1 });
    expect(MockRenderFactory('newest').declaration).toBe(newest);
    expect(MockRenderFactory(TargetComponent).declaration).not.toBe(
      first,
    );

    expect(ngMocks.formatText(render())).toBe('target');
    expect(render.declaration).toBe(first);
  });
});
