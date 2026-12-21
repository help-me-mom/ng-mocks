import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button[click], button[disabled], [cancel]',
  ['standalone' as never]: false,
})
class ActionDirective {}

@Directive({
  selector: '[tracked]',
  host: { '(click)': 'track()' },
  ['standalone' as never]: false,
})
class TrackedDirective {
  public clicks = 0;
  public track(): void {
    this.clicks += 1;
  }
}

@Directive({
  selector: '[locked]',
  host: { disabled: '' },
  ['standalone' as never]: false,
})
class LockedDirective {}

// View Engine merges each pair into identical records. Ivy retains template attributes.
/**
 * A directive can add the same listener or attribute as the template.
 * Keep the actual host behavior and check template ownership when
 * the compiler retains separate records.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15945
 */
describe('ng-mocks-reveal:host selectors', () => {
  beforeEach(() =>
    MockBuilder(ActionDirective)
      .keep(TrackedDirective)
      .keep(LockedDirective),
  );

  it('keeps both host listeners and the single template action active', () => {
    let saves = 0;
    const fixture = MockRender(
      '<button cancel tracked (click)="save()"></button><button cancel tracked></button>',
      {
        save: () => {
          saves += 1;
        },
      },
    );
    const buttons = ngMocks.revealAll(fixture, ['cancel']);
    expect(buttons.length).toBe(2);
    ngMocks.click(buttons[1]);
    expect(saves).toBe(0);
    ngMocks.click(buttons[0]);
    expect(saves).toBe(1);
    expect(ngMocks.get(buttons[0], TrackedDirective).clicks).toBe(1);
    expect(ngMocks.get(buttons[1], TrackedDirective).clicks).toBe(1);
  });

  it('keeps both disabled hosts accessible through the static selector', () => {
    const fixture = MockRender(
      '<button cancel locked disabled></button><button cancel locked></button>',
    );
    const buttons = ngMocks.revealAll(fixture, ['cancel']);
    expect(buttons.length).toBe(2);
    expect(buttons[0].nativeNode.disabled).toBe(true);
    expect(buttons[1].nativeNode.disabled).toBe(true);
  });

  // Angular 9–11 compile both engines. Only the Ivy definition keeps the two origins separate.
  if (
    (ActionDirective as typeof ActionDirective & { ɵdir?: object })
      .ɵdir
  ) {
    it('distinguishes a template listener from an identical host listener', () => {
      const fixture = MockRender(
        '<button cancel tracked (click)="save()"></button><button cancel tracked></button>',
        {
          save: () => undefined,
        },
      );
      const matches = ngMocks.revealAll(fixture, ['click']);
      expect(matches.length).toBe(1);
      expect(matches[0] === ngMocks.find(fixture, 'button')).toBe(
        true,
      );
      expect(ngMocks.revealAll(fixture, ['cancel']).length).toBe(2);
    });

    it('distinguishes a static attribute from an identical fixed host attribute', () => {
      const fixture = MockRender(
        '<button cancel locked disabled></button><button cancel locked></button>',
      );
      const matches = ngMocks.revealAll(fixture, ['disabled']);
      expect(matches.length).toBe(1);
      expect(matches[0] === ngMocks.find(fixture, 'button')).toBe(
        true,
      );
      expect(ngMocks.revealAll(fixture, ['cancel']).length).toBe(2);
    });
  }
});
