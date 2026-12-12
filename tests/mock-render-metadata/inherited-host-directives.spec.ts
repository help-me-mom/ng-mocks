import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class HostDirective {
  @Input() public value = '';
  @Output() public readonly changed = new EventEmitter<string>();
}

@Directive({
  standalone: true,
  hostDirectives: [
    {
      directive: HostDirective,
      inputs: ['value: shared'],
      outputs: ['changed: sent'],
    },
  ],
})
class BaseDirective {}

@Component({
  selector: 'target-inherited-host',
  standalone: true,
  template: '',
})
class TargetComponent extends BaseDirective {
  public readonly writes: string[] = [];

  @Input('shared') public set label(value: string) {
    this.writes.push(value);
  }

  @Output('sent') public readonly sentEvent =
    new EventEmitter<string>();
}

describe('mock-render-metadata:inherited-host-directives', () => {
  beforeEach(() => MockBuilder([TargetComponent, HostDirective]));

  it('binds a shared public name once for both recipients', () => {
    const events: string[] = [];
    const fixture = MockRender(TargetComponent, {
      shared: 'initial',
      sent: (value: string) => events.push(value),
    });
    const target = fixture.point.componentInstance;
    const host = ngMocks.findInstance(fixture, HostDirective);

    expect(target.writes).toEqual(['initial']);
    expect(host.value).toBe('initial');
    target.sentEvent.emit('component');
    host.changed.emit('directive');
    expect(events).toEqual(['component', 'directive']);
  });
});
