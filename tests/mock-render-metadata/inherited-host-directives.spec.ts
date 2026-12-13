import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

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

@Directive({ standalone: true })
class LocalHost {}

@Directive({
  selector: '[derivedHost]',
  standalone: true,
  hostDirectives: [LocalHost],
})
class DerivedDirective extends BaseDirective {}

@Directive({
  selector: '[keptOwner]',
  standalone: true,
  hostDirectives: [LocalHost],
})
class KeptDirective extends BaseDirective {}

@Directive({ standalone: true })
class IntermediateDirective extends BaseDirective {}

@Directive({ selector: '[nestedOwner]', standalone: true })
class NestedDirective extends IntermediateDirective {}

class PlainIntermediate extends BaseDirective {}

@Directive({ selector: '[plainOwner]', standalone: true })
class PlainOwnerDirective extends PlainIntermediate {}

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

describe('mock-render-metadata:inherited host overrides', () => {
  it('mocks an inherited host without changing the owner or its local host', async () => {
    await MockBuilder(KeptDirective)
      .keep(LocalHost)
      .mock(HostDirective);
    const fixture = MockRender(
      '<div keptOwner shared="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective);

    expect(
      isMockOf(ngMocks.get(el, KeptDirective), KeptDirective),
    ).toBe(false);
    expect(isMockOf(ngMocks.get(el, LocalHost), LocalHost)).toBe(
      false,
    );
    expect(isMockOf(host, HostDirective)).toBe(true);
    expect(host.value).toBe('bound');
    expect(ngMocks.input(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(host.changed);
  });

  it('applies the same host choice to siblings and through an intermediate class', async () => {
    await MockBuilder([KeptDirective, NestedDirective]).mock(
      HostDirective,
    );
    const fixture = MockRender(
      '<div keptOwner shared="first"></div><span nestedOwner shared="second"></span>',
    );
    const first = ngMocks.get(
      ngMocks.find(fixture, 'div'),
      HostDirective,
    );
    const second = ngMocks.get(
      ngMocks.find(fixture, 'span'),
      HostDirective,
    );

    expect(isMockOf(first, HostDirective)).toBe(true);
    expect(first.value).toBe('first');
    expect(isMockOf(second, HostDirective)).toBe(true);
    expect(second.value).toBe('second');
  });

  it('mocks the inherited host once through an undecorated intermediate class', async () => {
    await MockBuilder(PlainOwnerDirective).mock(HostDirective);
    const fixture = MockRender(
      '<div plainOwner shared="bound"></div>',
    );
    const hosts = ngMocks.findInstances(fixture, HostDirective);

    // The intermediate class inherits the definition but does not declare a host.
    expect(hosts.length).toBe(1);
    expect(isMockOf(hosts[0], HostDirective)).toBe(true);
    expect(hosts[0].value).toBe('bound');
    expect(ngMocks.output(ngMocks.find(fixture, 'div'), 'sent')).toBe(
      hosts[0].changed,
    );
  });

  it('reads inherited aliases after TestBed removes the local host', () => {
    // Let Angular compile the override before ng-mocks reflects the owner.
    TestBed.overrideDirective(DerivedDirective, {
      set: { hostDirectives: [] },
    });
    TestBed.configureTestingModule({ imports: [DerivedDirective] });
    const fixture = MockRender(
      '<div derivedHost shared="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective);
    expect(ngMocks.get(el, LocalHost, undefined)).toBeUndefined();
    expect(host.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'sent', undefined)).toBe(host.changed);
  });
});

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
