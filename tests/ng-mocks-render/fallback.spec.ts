import { Component, OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'fallback-shell',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class ShellComponent {}

const events: string[] = [];

@Component({
  selector: 'fallback-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'projected',
})
class ChildComponent implements OnDestroy {
  public constructor() {
    events.push('created');
  }

  public ngOnDestroy(): void {
    events.push('destroyed');
  }
}

describe('ng-mocks-render:fallback', () => {
  // Angular 9-11 also run these files with View Engine. Only Ivy
  // renders a fallback view for a component without query metadata.
  if (
    !(ShellComponent as typeof ShellComponent & { ɵcmp?: unknown })
      .ɵcmp
  ) {
    it('needs Ivy declaration metadata', () => {
      expect('ɵcmp' in ShellComponent).toBe(false);
    });

    return;
  }

  beforeEach(() => {
    events.length = 0;
    TestBed.configureTestingModule({
      declarations: [MockComponent(ShellComponent), ChildComponent],
    });
  });

  it('destroys the embedded view with its owner', () => {
    const fixture = MockRender(
      '<fallback-shell><ng-template #body><fallback-child></fallback-child></ng-template></fallback-shell>',
    );
    const shell = ngMocks.findInstance(fixture, ShellComponent);
    ngMocks.render(shell, ngMocks.findTemplateRef(fixture, 'body'));
    expect(events).toEqual(['created']);
    fixture.detectChanges();
    expect(ngMocks.formatText(ngMocks.find('fallback-shell'))).toBe(
      'projected',
    );

    fixture.destroy();
    expect(events).toEqual(['created', 'destroyed']);
  });

  it('destroys only the remaining view after hiding an earlier view', () => {
    const fixture = MockRender(
      '<fallback-shell><ng-template #body><fallback-child></fallback-child></ng-template></fallback-shell>',
    );
    const shell = ngMocks.findInstance(fixture, ShellComponent);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    ngMocks.render(shell, body);
    ngMocks.hide(shell);
    expect(events).toEqual(['created', 'destroyed']);
    expect(ngMocks.formatText(ngMocks.find('fallback-shell'))).toBe(
      '',
    );

    ngMocks.render(shell, body);
    fixture.destroy();
    expect(events).toEqual([
      'created',
      'destroyed',
      'created',
      'destroyed',
    ]);
  });
});
