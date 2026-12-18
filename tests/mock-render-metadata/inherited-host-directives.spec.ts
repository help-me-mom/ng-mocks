import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  isNgDef,
  MockBuilder,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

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

@Directive({ standalone: true })
class EmptyBase {}

@Directive({ selector: '[addedHostOwner]', standalone: true })
class AddedHostOwner extends EmptyBase {}

@Directive({ standalone: true })
class Intermediate extends EmptyBase {}

@Directive({ selector: '[deepHostOwner]', standalone: true })
class DeepHostOwner extends Intermediate {}

@Component({
  selector: 'target-added-host',
  standalone: true,
  template: '',
})
class AddedHostComponent extends EmptyBase {}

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

class Dependency {}

@Directive({
  standalone: true,
  hostDirectives: [HostDirective],
  providers: [Dependency],
})
class BaseWithProvider {}

class ProviderIntermediate extends BaseWithProvider {}

@Directive({ selector: '[providerOwner]', standalone: true })
class ProviderOwnerDirective extends ProviderIntermediate {}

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
  it('reads the first host added to a base class by TestBed', () => {
    TestBed.configureTestingModule({ imports: [AddedHostOwner] });
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['value: shared'],
            outputs: ['changed: sent'],
          },
        ],
      },
    });
    // Recompile the owner so Angular inherits the new host.
    TestBed.overrideDirective(AddedHostOwner, {
      set: { providers: [] },
    });
    const fixture = MockRender(
      '<div addedHostOwner shared="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective);

    expect(host.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'sent', undefined)).toBe(host.changed);
  });

  it('renders the inherited input through an intermediate directive with no hosts', () => {
    TestBed.configureTestingModule({ imports: [DeepHostOwner] });
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['value: shared'],
            outputs: ['changed: sent'],
          },
        ],
      },
    });
    TestBed.overrideDirective(DeepHostOwner, {
      set: { providers: [] },
    });
    // MockRender builds the wrapper before TestBed recompiles the owner.
    const events: string[] = [];
    const fixture = MockRender(DeepHostOwner, {
      shared: 'bound',
      sent: (value: string) => events.push(value),
    });
    const host = ngMocks.get(fixture.point, HostDirective);
    expect(host.value).toBe('bound');
    host.changed.emit('first');
    expect(events).toEqual(['first']);
  });

  it('inherits a host across an intermediate directive without overrides', () => {
    TestBed.configureTestingModule({ imports: [DeepHostOwner] });
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['value: shared'] },
        ],
      },
    });
    TestBed.overrideDirective(DeepHostOwner, {
      set: { providers: [] },
    });
    const fixture = MockRender(
      '<div deepHostOwner shared="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, HostDirective).value).toBe('bound');
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
  });

  it('includes the new base host alongside an intermediate host', () => {
    @Directive({ standalone: true, hostDirectives: [LocalHost] })
    class Middle extends EmptyBase {}
    @Directive({ selector: '[leafHost]', standalone: true })
    class Leaf extends Middle {}

    TestBed.configureTestingModule({ imports: [Leaf] });
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['value: shared'] },
        ],
      },
    });
    TestBed.overrideDirective(Leaf, { set: { providers: [] } });
    const fixture = MockRender('<div leafHost shared="bound"></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, HostDirective).value).toBe('bound');
    expect(ngMocks.get(el, LocalHost)).toBeDefined();
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
  });

  it('binds a host added after the component was reflected', async () => {
    expect(isNgDef(AddedHostComponent, 'c')).toBe(true);
    TestBed.configureTestingModule({ imports: [AddedHostComponent] });
    TestBed.overrideDirective(EmptyBase, {
      add: {
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['value: shared'],
            outputs: ['changed: sent'],
          },
        ],
      },
    });
    TestBed.overrideComponent(AddedHostComponent, {
      set: { providers: [] },
    });
    // The render wrapper must pick up the recompiled component's bindings.
    await TestBed.compileComponents();
    const events: string[] = [];
    const fixture = MockRender(AddedHostComponent, {
      shared: 'bound',
      sent: (value: string) => events.push(value),
    });
    const host = ngMocks.findInstance(fixture, HostDirective);
    expect(host.value).toBe('bound');
    host.changed.emit('first');
    expect(events).toEqual(['first']);
  });

  it('refreshes a child mock generated while the first base host is pending', async () => {
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['value: shared'],
            outputs: ['changed: sent'],
          },
        ],
      },
    });
    TestBed.overrideDirective(AddedHostOwner, {
      set: { providers: [] },
    });
    // The child still has its original definition until Angular compiles it.
    MockDirective(AddedHostOwner);
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      imports: [MockDirective(AddedHostOwner)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div addedHostOwner shared="bound" (sent)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective);
    expect(isMockOf(host, HostDirective)).toBe(true);
    expect(host.value).toBe('bound');
    host.changed.emit('first');
    expect(events).toEqual(['first']);
    expect(ngMocks.output(el, 'sent')).toBe(host.changed);
  });

  it('updates a cached child when the base gains a host and when TestBed resets', async () => {
    MockDirective(AddedHostOwner);
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['value: shared'] },
        ],
      },
    });
    TestBed.overrideDirective(AddedHostOwner, {
      set: { providers: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      imports: [MockDirective(AddedHostOwner)],
    });
    const fixture = MockRender(
      '<div addedHostOwner shared="bound"></div>',
    );
    const host = ngMocks.findInstance(fixture, HostDirective);
    expect(isMockOf(host, HostDirective)).toBe(true);
    expect(host.value).toBe('bound');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MockDirective(AddedHostOwner)],
    });
    const reset = MockRender('<div addedHostOwner></div>');
    expect(
      ngMocks.findInstance(reset, HostDirective, undefined),
    ).toBeUndefined();
  });

  it('mocks the first host added to a base before the builder runs', async () => {
    TestBed.overrideDirective(EmptyBase, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['value: shared'] },
        ],
      },
    });
    TestBed.overrideDirective(AddedHostOwner, {
      set: { providers: [] },
    });
    await TestBed.compileComponents();
    await MockBuilder(AddedHostOwner).mock(HostDirective);
    const fixture = MockRender(
      '<div addedHostOwner shared="bound"></div>',
    );
    const host = ngMocks.findInstance(fixture, HostDirective);
    expect(isMockOf(host, HostDirective)).toBe(true);
    expect(host.value).toBe('bound');
  });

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

  it('keeps a local host set on the intermediate class', async () => {
    TestBed.overrideDirective(PlainIntermediate, {
      set: { hostDirectives: [LocalHost] },
    });
    await MockBuilder(PlainOwnerDirective)
      .mock(HostDirective)
      .keep(LocalHost);
    const fixture = MockRender(
      '<div plainOwner shared="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');

    expect(isMockOf(ngMocks.get(el, LocalHost), LocalHost)).toBe(
      false,
    );
    expect(
      isMockOf(ngMocks.get(el, HostDirective), HostDirective),
    ).toBe(true);
    expect(ngMocks.input(el, 'shared')).toBe('bound');
  });

  it('mocks a host added to the intermediate class alongside its inherited host', async () => {
    TestBed.overrideDirective(PlainIntermediate, {
      add: { hostDirectives: [LocalHost] },
    });
    await MockBuilder(PlainOwnerDirective)
      .mock(HostDirective)
      .mock(LocalHost);
    const fixture = MockRender('<div plainOwner></div>');
    const hosts = ngMocks.findInstances(fixture, HostDirective);

    expect(hosts.length).toBe(1);
    expect(isMockOf(hosts[0], HostDirective)).toBe(true);
    expect(
      isMockOf(ngMocks.findInstance(fixture, LocalHost), LocalHost),
    ).toBe(true);
  });

  it('keeps one inherited host when the intermediate class is a provider token', async () => {
    const supplied = new PlainIntermediate();
    await MockBuilder(PlainOwnerDirective)
      .mock(HostDirective)
      .provide({ provide: PlainIntermediate, useValue: supplied });
    const fixture = MockRender(
      '<div plainOwner shared="bound"></div>',
    );
    const hosts = ngMocks.findInstances(fixture, HostDirective);

    expect(TestBed.inject(PlainIntermediate)).toBe(supplied);
    expect(hosts.length).toBe(1);
    expect(isMockOf(hosts[0], HostDirective)).toBe(true);
    expect(hosts[0].value).toBe('bound');
  });

  it('keeps a compiled host addition when mocking the inherited host', async () => {
    TestBed.overrideDirective(PlainIntermediate, {
      add: { hostDirectives: [LocalHost] },
    });
    // TestBed now gives the intermediate class its own compiled definition.
    await TestBed.compileComponents();
    await MockBuilder(PlainOwnerDirective)
      .keep(LocalHost)
      .mock(HostDirective);
    const fixture = MockRender('<div plainOwner></div>');
    const hosts = ngMocks.findInstances(fixture, HostDirective);

    expect(hosts.length).toBe(1);
    expect(isMockOf(hosts[0], HostDirective)).toBe(true);
    expect(
      isMockOf(ngMocks.findInstance(fixture, LocalHost), LocalHost),
    ).toBe(false);
  });

  it('keeps an inherited host excluded when also overriding providers', async () => {
    const supplied = new ProviderIntermediate();
    await MockBuilder(ProviderOwnerDirective)
      .exclude(HostDirective)
      .exclude(Dependency)
      .provide({ provide: ProviderIntermediate, useValue: supplied });
    const fixture = MockRender('<div providerOwner></div>');
    const el = ngMocks.find(fixture, 'div');

    expect(TestBed.inject(ProviderIntermediate)).toBe(supplied);
    expect(ngMocks.get(el, HostDirective, undefined)).toBeUndefined();
    expect(ngMocks.get(el, Dependency, undefined)).toBeUndefined();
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
