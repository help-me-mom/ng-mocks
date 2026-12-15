import {
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-shared-alias',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @Input('action') public callback?: (value: string) => void;
  @Output('action') public changed = new EventEmitter<string>();
}

describe('mock-render-factory:shared alias', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
  });

  it('retrieves a stub by its public name after stubbing the input field', () => {
    const render = MockRenderFactory(TargetComponent);
    const fixture = render<{
      action: () => void;
      callback: () => void;
      changed: EventEmitter<string>;
    }>();
    const wrapper = fixture.componentInstance;
    const action = () => undefined;
    ngMocks.stubMember(wrapper, 'callback', action);

    expect(ngMocks.stub(wrapper, 'action')).toBe(action);
    expect(ngMocks.stub(wrapper, 'callback')).toBe(action);
    fixture.detectChanges();
    expect(fixture.point.componentInstance.callback).toBe(action);
  });

  it('keeps the input method and calls the output on params', () => {
    let receiver: object | undefined;
    const events: string[] = [];
    class Params {
      public action(value: string): void {
        receiver = this;
        events.push(value);
      }
    }

    const params = new Params();
    const fixture = MockRender(TargetComponent, params);
    const target = fixture.point.componentInstance;

    expect(fixture.componentInstance.action).toBe(params.action);
    expect(target.callback).toBe(params.action);
    target.changed.emit('first');
    expect(events).toEqual(['first']);
    expect(receiver === params).toBe(true);
  });

  it('keeps the original output receiver when a second fixture reuses the input method', () => {
    let receiver: object | undefined;
    const events: string[] = [];
    const params = {
      action(value: string) {
        receiver = this;
        events.push(value);
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['action']);
    const first = factory(params);
    const second = factory(first.componentInstance);

    expect(second.point.componentInstance.callback).toBe(
      params.action,
    );
    second.point.componentInstance.changed.emit('second');

    expect(events).toEqual(['second']);
    expect(receiver === params).toBe(true);
  });

  it('stores the emitted value on the wrapper after removing a binding', () => {
    const events: string[] = [];
    const params: { action?: string | ((value: string) => void) } = {
      action: value => events.push(value),
    };
    const fixture = MockRender(TargetComponent, params);
    const wrapper = fixture.componentInstance;
    delete wrapper.action;
    fixture.point.componentInstance.changed.emit('first');

    expect(events).toEqual([]);
    expect(fixture.componentInstance.action).toEqual('first');
  });

  it('keeps receivers separate after reassigning a method', () => {
    const receivers: object[] = [];
    const events: string[] = [];
    const first = {
      action(value: string) {
        receivers.push(this);
        events.push(value);
      },
    };
    const second = { action: first.action };
    const factory = MockRenderFactory(TargetComponent, ['action']);
    const firstFixture = factory(first);
    const secondFixture = factory(second);

    const replacement = function (this: object, value: string) {
      receivers.push(this);
      events.push(`updated:${value}`);
    };
    firstFixture.componentInstance.action = replacement;
    firstFixture.detectChanges();

    expect(first.action).toBe(replacement);
    expect(firstFixture.point.componentInstance.callback).toBe(
      replacement,
    );
    expect(secondFixture.point.componentInstance.callback).toBe(
      second.action,
    );
    firstFixture.point.componentInstance.changed.emit('one');
    secondFixture.point.componentInstance.changed.emit('two');
    expect(events).toEqual(['updated:one', 'two']);
    expect(receivers[0] === first).toBe(true);
    expect(receivers[1] === second).toBe(true);
  });
});
