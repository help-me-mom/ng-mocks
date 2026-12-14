import {
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender } from 'ng-mocks';

@Component({
  selector: 'target-param-methods',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @Input('format') public formatter?: (value: string) => string;
  @Output('changed') public valueChanged = new EventEmitter<string>();
}

describe('mock-render-factory:param methods', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
  });

  it('passes a prototype method to a callable input by identity', () => {
    class Params {
      public format(value: string): string {
        return value.toUpperCase();
      }
    }

    const params = new Params();
    const fixture = MockRender(TargetComponent, params);
    expect(fixture.componentInstance.format).toBe(params.format);
    expect(fixture.point.componentInstance.formatter).toBe(
      params.format,
    );
  });

  it('calls a prototype output handler with the params as its receiver', () => {
    let receiver: object | undefined;
    const events: string[] = [];
    class Params {
      public changed(value: string): void {
        receiver = this;
        events.push(value);
      }
    }

    const params = new Params();
    const fixture = MockRender(TargetComponent, params);
    fixture.point.componentInstance.valueChanged.emit('first');
    expect(events).toEqual(['first']);
    expect(receiver === params).toBe(true);
  });
});
