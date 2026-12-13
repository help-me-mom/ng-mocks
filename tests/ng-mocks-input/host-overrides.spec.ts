import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({ standalone: true })
class Host {
  @Input('original') public value = '';
  @Output('originalChange') public changed =
    new EventEmitter<string>();
}

@Directive({
  selector: '[hostOwner]',
  standalone: true,
  hostDirectives: [
    {
      directive: Host,
      inputs: ['original: exposed'],
      outputs: ['originalChange: exposedChange'],
    },
  ],
})
class Owner {}

@Directive({ standalone: true })
class AddedHost {}

describe('ng-mocks-input:kept owner overrides', () => {
  afterEach(ngMocks.reset);

  it('uses the overridden aliases when mocking the host of a kept owner', async () => {
    TestBed.overrideDirective(Owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });
    await MockBuilder(Owner).mock(Host);

    const events: string[] = [];
    const fixture = MockRender(
      '<div hostOwner renamed="bound" (renamedChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, Host);
    expect(isMockOf(ngMocks.get(el, Owner), Owner)).toBe(false);
    expect(isMockOf(host, Host)).toBe(true);
    expect(host.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'renamed', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'renamedChange', undefined)).toBe(
      host.changed,
    );
    host.changed.emit('sent');
    expect(events).toEqual(['sent']);
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
  });

  it('does not reattach a removed host when its mock is available', async () => {
    TestBed.overrideDirective(Owner, { set: { hostDirectives: [] } });
    await MockBuilder(Owner).mock(Host);

    const fixture = MockRender(
      '<div hostOwner exposed="ignored"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, Owner)).toBeDefined();
    expect(ngMocks.get(el, Host, undefined)).toBeUndefined();
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
  });

  it('rebuilds after a user override replaces the host chosen by the builder', async () => {
    const builder = MockBuilder(Owner).mock(Host);
    await builder;
    TestBed.overrideDirective(Owner, { set: { hostDirectives: [] } });
    await builder;

    const fixture = MockRender(
      '<div hostOwner exposed="ignored"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, Host, undefined)).toBeUndefined();
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
  });

  it('mocks a replacement host added to a kept owner', async () => {
    TestBed.overrideDirective(Owner, {
      set: { hostDirectives: [AddedHost] },
    });
    await MockBuilder(Owner).mock(AddedHost);

    const fixture = MockRender('<div hostOwner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(isMockOf(ngMocks.get(el, AddedHost), AddedHost)).toBe(
      true,
    );
    expect(ngMocks.get(el, Host, undefined)).toBeUndefined();
  });
});

describe('ng-mocks-input:generated host overrides', () => {
  afterEach(ngMocks.reset);

  it('uses the host aliases on the source when creating a mock', () => {
    TestBed.overrideDirective(Owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });
    TestBed.configureTestingModule({
      imports: [MockDirective(Owner)],
    });

    const events: string[] = [];
    const fixture = MockRender(
      '<div hostOwner renamed="bound" (renamedChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, Host);
    expect(host.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'renamed', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'renamedChange', undefined)).toBe(
      host.changed,
    );
    host.changed.emit('sent');
    expect(events).toEqual(['sent']);
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
  });

  it('keeps the overridden aliases when TestBed mixes a mock and a real import', () => {
    TestBed.overrideDirective(Owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });
    // A real import makes TestBed rebuild the selected mock's metadata.
    TestBed.configureTestingModule({
      imports: [MockDirective(Owner), AddedHost],
    });
    const fixture = MockRender(
      '<div hostOwner renamed="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, Host);
    expect(host.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'renamed')).toBe('bound');
    expect(ngMocks.output(el, 'renamedChange')).toBe(host.changed);
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
  });

  it('removes a host from a previously selected mock only for the mixed TestBed', () => {
    const owner = MockDirective(Owner);
    TestBed.overrideDirective(Owner, { set: { hostDirectives: [] } });
    TestBed.configureTestingModule({ imports: [owner, AddedHost] });
    const first = MockRender(
      '<div hostOwner exposed="ignored"></div>',
    );
    const el = ngMocks.find(first, 'div');
    expect(el.providerTokens).toContain(owner);
    expect(ngMocks.get(el, Owner)).toBe(el.injector.get(owner));
    expect(ngMocks.get(el, Host, undefined)).toBeUndefined();
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    // The same mock must still have its original host after TestBed resets.
    TestBed.configureTestingModule({ imports: [owner] });
    const second = MockRender(
      '<div hostOwner exposed="restored"></div>',
    );
    const restored = ngMocks.find(second, 'div');
    expect(restored.providerTokens).toContain(owner);
    expect(ngMocks.get(restored, Host).value).toBe('restored');
    expect(ngMocks.output(restored, 'exposedChange')).toBe(
      ngMocks.get(restored, Host).changed,
    );
  });

  it('rebuilds the owner when a host added by an override changes', () => {
    TestBed.overrideDirective(Owner, {
      set: { hostDirectives: [AddedHost] },
    });
    const original = MockDirective(Owner);
    // The dependency on AddedHost exists only in the active override.
    TestBed.overrideDirective(AddedHost, {
      set: { hostDirectives: [Host] },
    });
    const active = MockDirective(Owner);
    expect(active).not.toBe(original);
    expect(MockDirective(Owner)).toBe(active);
    TestBed.configureTestingModule({ imports: [active] });
    const fixture = MockRender('<div hostOwner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, AddedHost, undefined)).toBeDefined();
    expect(ngMocks.get(el, Host, undefined)).toBeDefined();
  });

  it('drops a cached host when the source removes it and restores it after reset', () => {
    const original = MockDirective(Owner);
    TestBed.overrideDirective(Owner, { set: { hostDirectives: [] } });
    const active = MockDirective(Owner);
    expect(active).not.toBe(original);
    expect(MockDirective(Owner)).toBe(active);
    TestBed.configureTestingModule({ imports: [active] });
    const first = MockRender(
      '<div hostOwner exposed="ignored"></div>',
    );
    const el = ngMocks.find(first, 'div');
    expect(ngMocks.get(el, Host, undefined)).toBeUndefined();
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [MockDirective(Owner)],
    });
    const second = MockRender(
      '<div hostOwner exposed="restored"></div>',
    );
    const restored = ngMocks.find(second, 'div');
    expect(ngMocks.get(restored, Host).value).toBe('restored');
    expect(ngMocks.output(restored, 'exposedChange')).toBe(
      ngMocks.get(restored, Host).changed,
    );
  });
});

describe('ng-mocks-input:cached host overrides', () => {
  ngMocks.faster();

  it('reuses the testing module after the builder applies its own host override', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner)
      .mock(Host)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    TestBed.resetTestingModule();
    await builder;

    expect(compilations).toBe(1);
    const fixture = MockRender(
      '<div hostOwner exposed="bound"></div>',
    );
    const host = ngMocks.findInstance(fixture, Host);
    expect(isMockOf(host, Host)).toBe(true);
    expect(host.value).toBe('bound');
  });
});

describe('ng-mocks-input:host-overrides', () => {
  it('resolves new exposures for the real owner', () => {
    TestBed.configureTestingModule({
      imports: [Owner],
    }).overrideDirective(Owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });

    const el = ngMocks.find(
      MockRender('<div hostOwner renamed="bound"></div>'),
      'div',
    );
    const host = ngMocks.get(el, Host);
    expect(host.value).toBe('bound');
    expect(ngMocks.input(el, 'renamed', null)).toBe('bound');
    expect(ngMocks.output(el, 'renamedChange', null)).toBe(
      host.changed,
    );
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
  });

  it('resolves new exposures for the generated owner', () => {
    const owner = MockDirective(Owner);
    TestBed.configureTestingModule({
      imports: [owner],
    }).overrideDirective(owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });

    const el = ngMocks.find(
      MockRender('<div hostOwner renamed="bound"></div>'),
      'div',
    );
    const host = ngMocks.get(el, Host);
    expect(host.value).toBe('bound');
    expect(ngMocks.input(el, 'renamed', null)).toBe('bound');
    expect(ngMocks.output(el, 'renamedChange', null)).toBe(
      host.changed,
    );
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
  });
});
