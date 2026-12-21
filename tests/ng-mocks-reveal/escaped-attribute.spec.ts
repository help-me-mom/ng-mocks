import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button[items\\$], [cancel]',
  ['standalone' as never]: false,
})
class ActionDirective {
  @Input() public items$ = '';
}

@Directive({
  selector: 'button[saved\\$]',
  ['standalone' as never]: false,
})
class SaveDirective {
  @Output() public saved$ = new EventEmitter<void>();
}

/**
 * An escaped attribute name can appear only in an output listener.
 * Check that reveal locates that binding and distinguishes an input
 * with the same spelling from another selector alternative.
 */
describe('ng-mocks-reveal:escaped attribute', () => {
  beforeEach(() => MockBuilder(ActionDirective).keep(SaveDirective));

  it('finds the selector attribute even when the binding only listens for an output', () => {
    let saves = 0;
    const fixture = MockRender(
      '<button (saved$)="save()"></button><button></button>',
      {
        save: () => {
          saves += 1;
        },
      },
    );
    const first = ngMocks.find(fixture, SaveDirective);
    expect(ngMocks.revealAll(fixture, ['saved$'])).toEqual([first]);
    ngMocks.get(first, SaveDirective).saved$.emit();
    expect(saves).toBe(1);
  });

  it('distinguishes a bound input from the other selector alternative', () => {
    const fixture = MockRender(
      '<button [items$]="label"></button><button cancel></button>',
      { label: 'Save' },
    );
    const first = ngMocks.find(fixture, 'button');
    expect(ngMocks.revealAll(fixture, 'button')).toEqual([first]);
    expect(ngMocks.revealAll(fixture, ['items$'])).toEqual([first]);
    expect(ngMocks.revealAll(fixture, ['cancel'])).toEqual([
      ngMocks.find(fixture, '[cancel]'),
    ]);
  });
});
