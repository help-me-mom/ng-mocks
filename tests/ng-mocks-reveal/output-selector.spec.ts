import {
  Directive,
  EventEmitter,
  HostBinding,
  HostListener,
  Output,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button[saved], [cancel], button[disabled]',
  ['standalone' as never]: false,
})
class ActionDirective {
  @Output() public saved = new EventEmitter<void>();
}

@Directive({
  selector: '[locked]',
  ['standalone' as never]: false,
})
class LockedDirective {
  @HostBinding('disabled') public disabled = true;
  @HostListener('saved') public saved(): void {}
}

/**
 * Host bindings added by another directive can look like template selectors.
 * Keep explicit properties and outputs, including multiple matches on a
 * single element, and exclude bindings supplied only by the host.
 */
describe('ng-mocks-reveal:output selector', () => {
  beforeEach(() =>
    MockBuilder(ActionDirective).keep(LockedDirective),
  );

  it('keeps an explicit property when another directive also binds it on the host', () => {
    const fixture = MockRender(
      '<button cancel locked [disabled]="true"></button><button cancel locked></button>',
    );
    const disabled = ngMocks.revealAll(fixture, ['disabled']);
    expect(disabled.length).toBe(1);
    expect(disabled[0] === ngMocks.find(fixture, 'button')).toBe(
      true,
    );
    expect(ngMocks.revealAll(fixture, ['saved']).length).toBe(0);
    expect(ngMocks.revealAll(fixture, ['cancel']).length).toBe(2);
  });

  it('keeps all matching alternatives on a button with both static and bound attributes', () => {
    const fixture = MockRender(
      '<button cancel [disabled]="true" (saved)="save()"></button>',
      { save: () => undefined },
    );
    expect(ngMocks.revealAll(fixture, ['disabled']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['saved']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['cancel']).length).toBe(1);
  });

  it('ignores host properties and listeners added by another directive', () => {
    const fixture = MockRender('<button cancel locked></button>');
    expect(ngMocks.revealAll(fixture, ['disabled']).length).toBe(0);
    expect(ngMocks.revealAll(fixture, ['saved']).length).toBe(0);
    expect(ngMocks.revealAll(fixture, ['cancel']).length).toBe(1);
  });

  it('uses a bound native property even without an equivalent directive input', () => {
    const fixture = MockRender(
      '<button [disabled]="true"></button><button cancel></button>',
    );
    const first = ngMocks.find(fixture, 'button');
    const disabled = ngMocks.revealAll(fixture, ['disabled']);
    const cancel = ngMocks.revealAll(fixture, ['cancel']);
    expect(disabled.length).toBe(1);
    expect(disabled[0] === first).toBe(true);
    expect(cancel.length).toBe(1);
    expect(cancel[0] === ngMocks.find(fixture, '[cancel]')).toBe(
      true,
    );
    expect(ngMocks.revealAll(fixture, ['saved']).length).toBe(0);
  });

  it('matches only the selector alternative that listens to the output', () => {
    let saves = 0;
    const fixture = MockRender(
      '<button (saved)="save()"></button><button cancel></button>',
      {
        save: () => {
          saves += 1;
        },
      },
    );
    const first = ngMocks.find(fixture, 'button');
    const saved = ngMocks.revealAll(fixture, ['saved']);
    const cancel = ngMocks.revealAll(fixture, ['cancel']);
    expect(saved.length).toBe(1);
    expect(saved[0] === first).toBe(true);
    expect(cancel.length).toBe(1);
    expect(cancel[0] === ngMocks.find(fixture, '[cancel]')).toBe(
      true,
    );
    ngMocks.get(first, ActionDirective).saved.emit();
    expect(saves).toBe(1);
  });
});
