import { Component, InjectionToken } from '@angular/core';

import {
  MockBuilder,
  MockInstance,
  MockRender,
  ngMocks,
} from 'ng-mocks';

let reads = 0;

@Component({
  selector: 'target-shell',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetShell {
  public static readonly options = new Proxy(
    {},
    {
      ownKeys: () => {
        reads += 1;
        return [];
      },
    },
  );
}

/**
 * A token can return a mock component with a rendered fallback view.
 * Check that the faster spy cache leaves its Angular view and static options alone.
 */
describe('ngMocks.faster:auto-spy:fallback', () => {
  // Only Ivy can render a template without a content query.
  if (
    !(TargetShell as typeof TargetShell & { ɵcmp?: unknown }).ɵcmp
  ) {
    it('needs Ivy declaration metadata', () => {
      expect('ɵcmp' in TargetShell).toBe(false);
    });

    return;
  }

  ngMocks.faster();
  MockInstance.scope();

  it('leaves fallback views alone when a token returns a mock component', async () => {
    const token = new InjectionToken<TargetShell>('shell');
    MockInstance(token, () => ngMocks.findInstance(TargetShell));
    await MockBuilder().mock(TargetShell).mock(token);
    const fixture = MockRender(
      '<target-shell><ng-template #header>title</ng-template></target-shell>',
    );
    const shell = ngMocks.findInstance(TargetShell);
    ngMocks.render(shell, ngMocks.findTemplateRef('header'));
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('title');

    reads = 0;
    expect(ngMocks.get(token)).toBe(shell);
    expect(reads).toBe(0);
  });
});
