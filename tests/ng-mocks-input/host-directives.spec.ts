import {
  Directive,
  EventEmitter,
  Input,
  Output,
  VERSION,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[hosted]',
  standalone: true,
})
class HostDirective {
  @Input('original') public value = 'default';
  @Output('originalChange') public changed =
    new EventEmitter<string>();
}

@Directive({ standalone: true })
class DecorationDirective {}

@Directive({
  hostDirectives: [
    DecorationDirective,
    {
      directive: HostDirective,
      inputs: ['original: exposed'],
      outputs: ['originalChange: exposedChange'],
    },
  ],
  selector: '[owner]',
  standalone: true,
})
class OwnerDirective {}

@Directive({
  selector: '[derivedOwner]',
  standalone: true,
})
class DerivedDirective extends OwnerDirective {}

@Directive({
  hostDirectives: [HostDirective],
  selector: '[privateOwner]',
  standalone: true,
})
class PrivateOwnerDirective {
  @Input('original') public value = '';
  @Output('originalChange') public changed =
    new EventEmitter<string>();
}

describe('ng-mocks-input:private host bindings', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PrivateOwnerDirective],
    });
  });

  it('renders the public directive when its mock is a private host', () => {
    @Directive({ selector: '[target]', standalone: true })
    class TargetDirective {
      @Input() public target = '';
    }

    @Directive({
      selector: '[target]',
      standalone: true,
      hostDirectives: [MockDirective(TargetDirective)],
    })
    class SiblingDirective {}

    TestBed.configureTestingModule({
      imports: [SiblingDirective, TargetDirective],
    });
    const fixture = MockRender(TargetDirective, { target: 'bound' });

    expect(ngMocks.input(fixture.point, 'target')).toBe('bound');
    expect(fixture.point.componentInstance.target).toBe('bound');
  });

  it('reads the public input when a host has a private input with the same name', () => {
    const fixture = MockRender(
      '<div privateOwner [original]="value"></div>',
      { value: 'public' },
    );
    const el = ngMocks.find(fixture, 'div');

    expect(ngMocks.get(el, HostDirective).value).toBe('default');
    expect(ngMocks.get(el, PrivateOwnerDirective).value).toBe(
      'public',
    );
    expect(ngMocks.input(el, 'original')).toBe('public');
  });

  it('returns the emitter Angular subscribed to on the owner', () => {
    const events: string[] = [];
    const fixture = MockRender(
      '<div privateOwner (originalChange)="record($event)"></div>',
      { record: (event: string) => events.push(event) },
    );
    const el = ngMocks.find(fixture, 'div');
    const output = ngMocks.output<string>(el, 'originalChange');

    expect(output).toBe(
      ngMocks.get(el, PrivateOwnerDirective).changed,
    );
    output.emit('sent');
    expect(events).toEqual(['sent']);
  });
});

describe('ng-mocks-input:host-override', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OwnerDirective],
    }).overrideDirective(OwnerDirective, {
      set: {
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });
  });

  it('uses the exposed host instance when its owner provides the same token', () => {
    const provider = new HostDirective();
    TestBed.overrideDirective(OwnerDirective, {
      set: {
        providers: [{ provide: HostDirective, useValue: provider }],
      },
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div owner renamed="bound" (renamedChange)="record($event)"></div>',
      { record: (event: string) => events.push(event) },
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.input(el, 'renamed')).toBe('bound');
    ngMocks.output<string>(el, 'renamedChange').emit('sent');
    expect(events).toEqual(['sent']);
    expect(el.injector.get(HostDirective)).toBe(provider);
    expect(provider.value).toBe('default');
  });

  it('distinguishes exposed aliases of a real host and its mock', () => {
    TestBed.overrideDirective(OwnerDirective, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['original: first'] },
          {
            directive: MockDirective(HostDirective),
            inputs: ['original: second'],
            outputs: ['originalChange: secondChange'],
          },
        ],
      },
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div owner first="one" second="two" (secondChange)="record($event)"></div>',
      { record: (event: string) => events.push(event) },
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.input(el, 'first')).toBe('one');
    expect(ngMocks.input(el, 'second')).toBe('two');
    ngMocks.output<string>(el, 'secondChange').emit('sent');
    expect(events).toEqual(['sent']);
  });

  it('reads the current host input alias', () => {
    const fixture = MockRender(
      '<div owner [renamed]="value"></div>',
      { value: 'initial' },
    );
    const el = ngMocks.find(fixture, 'div');

    expect(ngMocks.get(el, HostDirective).value).toBe('initial');
    expect(ngMocks.input(el, 'renamed', null)).toBe('initial');
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
  });

  it('reads the current host output alias', () => {
    const el = ngMocks.find(MockRender('<div owner></div>'), 'div');
    const changed = ngMocks.get(el, HostDirective).changed;

    expect(ngMocks.output(el, 'renamedChange', null)).toBe(changed);
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
  });
});

describe('ng-mocks-input:host-directives', () => {
  beforeEach(() => MockBuilder([OwnerDirective, HostDirective]));

  it('reads the public name of an exposed input', () => {
    const fixture = MockRender(
      '<div owner [exposed]="value"></div>',
      { value: 'initial' },
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, HostDirective).value).toBe('initial');
    expect(ngMocks.input(el, 'exposed')).toBe('initial');
  });

  it('reads the public name of an exposed output', () => {
    const fixture = MockRender('<div owner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.output(el, 'exposedChange')).toBe(
      ngMocks.get(el, HostDirective).changed,
    );
  });

  it('hides the original names after the owner renames the bindings', () => {
    const fixture = MockRender('<div owner exposed="bound"></div>');
    const el = ngMocks.find(fixture, 'div');

    expect(ngMocks.get(el, HostDirective).value).toBe('bound');
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
  });

  it('returns the fallback for a missing host binding', () => {
    const fixture = MockRender('<div owner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.input(el, 'missing', null)).toBeNull();
  });
});

describe('ng-mocks-input:removed-host-directives', () => {
  it('ignores a host replaced by a lazy provider on a generated mock', () => {
    const owner = MockDirective(OwnerDirective);
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [owner],
    }).overrideDirective(owner, {
      set: {
        hostDirectives: [],
        providers: [
          {
            provide: HostDirective,
            useFactory: () => {
              calls += 1;
              return new HostDirective();
            },
          },
        ],
      },
    });

    const el = ngMocks.find(MockRender('<div owner></div>'), 'div');
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
    expect(calls).toBe(0);
    expect(ngMocks.get(el, HostDirective).value).toBe('default');
    expect(calls).toBe(1);
  });

  it('ignores a provider for a host directive removed by an override', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [OwnerDirective],
    }).overrideDirective(OwnerDirective, {
      set: {
        hostDirectives: [],
        providers: [
          {
            provide: HostDirective,
            useFactory: () => {
              calls += 1;
              return new HostDirective();
            },
          },
        ],
      },
    });

    const fixture = MockRender('<div owner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(calls).toBe(0);
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
    expect(calls).toBe(0);

    // The provider is available through DI, even though its bindings are absent.
    expect(ngMocks.get(el, HostDirective).value).toBe('default');
    expect(calls).toBe(1);
  });
});

describe('ng-mocks-input:inherited-host-directives', () => {
  // Angular 15 and 16 support host directives only on their declaring class.
  const inherits = Number(VERSION.major) >= 17;

  it('keeps inherited bindings when overriding the local providers', () => {
    TestBed.configureTestingModule({
      imports: [DerivedDirective],
    }).overrideDirective(DerivedDirective, {
      set: { providers: [] },
    });
    const fixture = MockRender(
      '<div derivedOwner exposed="inherited"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective, null);

    expect(!!host).toBe(inherits);
    expect(ngMocks.input(el, 'exposed', null)).toBe(
      inherits ? 'inherited' : null,
    );
    expect(ngMocks.output(el, 'exposedChange', null)).toBe(
      host ? host.changed : null,
    );
  });

  it('matches the bindings Angular attaches to the derived owner', async () => {
    await MockBuilder([DerivedDirective, HostDirective]);
    const fixture = MockRender(
      '<div derivedOwner exposed="inherited"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective, null);
    expect(!!host).toBe(inherits);
    expect(ngMocks.input(el, 'exposed', null)).toBe(
      inherits ? 'inherited' : null,
    );
    expect(ngMocks.output(el, 'exposedChange', null)).toBe(
      host ? host.changed : null,
    );
  });

  it('matches the same host directive scope on a mock', async () => {
    await MockBuilder().mock(DerivedDirective);
    const fixture = MockRender(
      '<div derivedOwner exposed="mock"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(!!ngMocks.get(el, HostDirective, null)).toBe(inherits);
    expect(ngMocks.input(el, 'exposed', null)).toBe(
      inherits ? 'mock' : null,
    );
  });
});
