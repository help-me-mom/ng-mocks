import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[bound]',
  exportAs: 'actual',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class BoundDirective {
  @Input() public value = 'default';
  @Output() public changed = new EventEmitter<string>();
}

describe('ng-mocks-input:directive instance', () => {
  // Angular 9–11 also run View Engine. Its compiler cannot register
  // a directive and a separate provider for its token on the same node.
  if (
    !(BoundDirective as typeof BoundDirective & { ɵdir?: unknown })
      .ɵdir
  ) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in BoundDirective).toBe(false);
    });

    return;
  }

  it('reads the bound directive without resolving a provider for its token', () => {
    let calls = 0;
    @Directive({
      selector: '[provide]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: BoundDirective,
          useFactory: () => {
            calls += 1;
            return new BoundDirective();
          },
        },
      ],
    })
    class OtherDirective {}

    TestBed.configureTestingModule({
      declarations: [BoundDirective, OtherDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div bound provide #actual="actual" value="bound" (changed)="record($event)"></div>',
      { record: (event: string) => events.push(event) },
    );
    const el = ngMocks.find(fixture, 'div');
    const actual: BoundDirective = el.references['actual'];
    expect(actual.value).toBe('bound');
    expect(ngMocks.input(el, 'value')).toBe('bound');
    const output = ngMocks.output<string>(el, 'changed');
    expect(output).toBe(actual.changed);
    output.emit('sent');
    expect(events).toEqual(['sent']);
    expect(calls).toBe(0);

    // The injector is still free to resolve the explicit provider.
    expect(el.injector.get(BoundDirective)).not.toBe(actual);
    expect(calls).toBe(1);
  });
});
