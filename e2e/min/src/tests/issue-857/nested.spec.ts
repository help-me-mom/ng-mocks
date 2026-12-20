import { Component } from '@angular/core';
import {
  MockBuilder,
  MockInstance,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'nested-target',
  standalone: false,
  template: '{{ name }}',
})
class NestedTargetComponent {
  public name = 'target';
}

/**
 * Restoring a nested scope could report a still-active outer mock as stale.
 * Check which customization survives each restore in the minified package
 * and verify the warnings at the suite and test boundaries.
 * @see https://github.com/help-me-mom/ng-mocks/issues/857
 */
describe('issue-857:nested scopes', () => {
  let original: typeof console.warn;
  const warnings: string[] = [];

  beforeAll(() => {
    original = console.warn;
    console.warn = message => {
      warnings.push(message);
    };
    ngMocks.config({ onMockInstanceRestoreNeed: 'warn' });
    MockInstance(NestedTargetComponent, 'name', 'suite');
  });

  afterAll(() => {
    MockInstance(NestedTargetComponent);
    ngMocks.config({ onMockInstanceRestoreNeed: null });
    console.warn = original;
  });

  beforeEach(() => MockBuilder(null, NestedTargetComponent));

  it('restores a test scope without reporting the suite customization', () => {
    MockInstance.remember();
    MockInstance(NestedTargetComponent, 'name', 'inside');
    MockInstance.restore();
    expect(
      MockRender(NestedTargetComponent).point.componentInstance.name,
    ).toBe('suite');
  });

  it('leaves the test customization active after restoring the inner scope', () => {
    expect(warnings).toEqual([]);
    MockInstance(NestedTargetComponent, 'name', 'first');
    MockInstance(NestedTargetComponent, 'name', 'outside');
    MockInstance.remember();
    MockInstance(NestedTargetComponent, 'name', 'inside');
    MockInstance.restore();
    expect(
      MockRender(NestedTargetComponent).point.componentInstance.name,
    ).toBe('outside');
  });

  it('reports the leaked declaration once at the start of the next test', () => {
    expect(
      MockRender(NestedTargetComponent).point.componentInstance.name,
    ).toBe('outside');
    expect(warnings).toEqual([
      [
        `MockInstance: side effects have been detected (${NestedTargetComponent.name}).`,
        'Forgot to add MockInstance.scope() or to call MockInstance.restore()?',
      ].join(' '),
    ]);
    MockInstance(NestedTargetComponent);
    warnings.length = 0;
  });

  it('leaves an explicit reset silent', () => {
    expect(warnings).toEqual([]);
  });
});
