import { TestBed } from '@angular/core/testing';
import { FormsModule, NgModel } from '@angular/forms';

import { isMockOf, MockModule, MockRender, ngMocks } from 'ng-mocks';

/**
 * A mocked NgModel can receive a disabled input independently of the native element.
 * Check that disabled bindings skip edits, focus and blur until enabled.
 * Distinguish the HTML disabled attribute from a bound string value of 'false'.
 */
describe('ng-mocks-change:disabled model', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [MockModule(FormsModule)],
    }),
  );

  it('respects disabled on a mocked ngModel binding until it is enabled', () => {
    const fixture = MockRender(
      '<input [disabled]="locked" [(ngModel)]="name"><input [(ngModel)]="other">',
      { locked: true, name: 'initial', other: 'other' },
    );
    const inputs = ngMocks.findAll('input');
    expect(isMockOf(ngMocks.get(inputs[0], NgModel), NgModel)).toBe(
      true,
    );

    ngMocks.change(inputs[0], 'ignored');
    ngMocks.change(inputs[1], 'updated');
    expect(fixture.componentInstance.name).toBe('initial');
    expect(fixture.componentInstance.other).toBe('updated');

    fixture.componentInstance.locked = false;
    fixture.detectChanges();
    ngMocks.change(inputs[0], 'accepted');
    expect(fixture.componentInstance.name).toBe('accepted');
  });

  it('skips focus and blur while the mocked model is disabled', () => {
    const events: string[] = [];
    const fixture = MockRender(
      '<input [disabled]="locked" [(ngModel)]="name" (focus)="record($event)" (blur)="record($event)">',
      {
        locked: true,
        name: 'initial',
        record: (event: Event) => events.push(event.type),
      },
    );

    ngMocks.touch('input');
    expect(events).toEqual([]);
    fixture.componentInstance.locked = false;
    fixture.detectChanges();
    ngMocks.touch('input');
    expect(events).toEqual(['focus', 'blur']);
  });

  it('respects the disabled attribute that a browser applies even for a false string', () => {
    const fixture = MockRender(
      '<input disabled="false" [(ngModel)]="name">',
      { name: 'initial' },
    );
    expect(
      ngMocks.find<HTMLInputElement>('input').nativeElement.disabled,
    ).toBe(true);
    ngMocks.change('input', 'ignored');
    expect(fixture.componentInstance.name).toBe('initial');
  });

  it('keeps a false string enabled when bound to the mocked ngModel input', () => {
    const fixture = MockRender(
      '<input [disabled]="locked" [(ngModel)]="name">',
      { locked: 'false', name: 'initial' },
    );
    expect(
      ngMocks.find<HTMLInputElement>('input').nativeElement.disabled,
    ).toBe(false);
    ngMocks.change('input', 'accepted');
    expect(fixture.componentInstance.name).toBe('accepted');
  });
});
