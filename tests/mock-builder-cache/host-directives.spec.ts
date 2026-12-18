import {
  Component,
  Directive,
  EventEmitter,
  forwardRef,
  Input,
  NgModule,
  Output,
  reflectComponentType,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({ standalone: true })
class FirstDirective {
  @Input() public value?: string;
}

@Directive({ standalone: true })
class SecondDirective {
  @Input() public value?: string;
}

describe('MockComponent:cached host directives', () => {
  it('reuses unchanged host aliases while refreshing a kept import', () => {
    @NgModule({})
    class StableAliasModule {}
    @Component({
      selector: 'cache-stable-alias',
      standalone: true,
      template: '',
      imports: [StableAliasModule],
      hostDirectives: [
        { directive: FirstDirective, inputs: ['value: exposed'] },
      ],
    })
    class StableAliasComponent {}

    ngMocks.globalKeep(StableAliasModule);
    try {
      const first = MockComponent(StableAliasComponent);
      TestBed.overrideModule(StableAliasModule, {
        add: { providers: [{ provide: 'flag', useValue: true }] },
      });
      const second = MockComponent(StableAliasComponent);
      expect(second).toBe(first);
      TestBed.configureTestingModule({ imports: [first, second] });
      const fixture = MockRender(
        '<cache-stable-alias exposed="bound"></cache-stable-alias>',
      );
      const element = ngMocks.find(fixture, 'cache-stable-alias');
      expect(ngMocks.get(element, FirstDirective).value).toBe(
        'bound',
      );
    } finally {
      ngMocks.globalWipe(StableAliasModule);
    }
  });

  it('updates a host alias while refreshing a kept import', () => {
    @NgModule({})
    class HostAliasModule {}
    const wrapper = {
      directive: FirstDirective,
      inputs: ['value: exposed'],
    };
    @Component({
      selector: 'cache-import-alias',
      standalone: true,
      template: '',
      imports: [HostAliasModule],
      hostDirectives: [wrapper],
    })
    class ImportAliasComponent {}

    ngMocks.globalKeep(HostAliasModule);
    try {
      const first = MockComponent(ImportAliasComponent);
      TestBed.overrideModule(HostAliasModule, {
        add: { providers: [{ provide: 'flag', useValue: true }] },
      });
      wrapper.inputs = ['value: renamed'];
      const second = MockComponent(ImportAliasComponent);
      expect(second).not.toBe(first);
      TestBed.configureTestingModule({ imports: [second] });
      const fixture = MockRender(
        '<cache-import-alias renamed="bound"></cache-import-alias>',
      );
      const element = ngMocks.find(fixture, 'cache-import-alias');
      expect(ngMocks.get(element, FirstDirective).value).toBe(
        'bound',
      );
      expect(ngMocks.input(element, 'renamed')).toBe('bound');
    } finally {
      ngMocks.globalWipe(HostAliasModule);
    }
  });

  it('updates the exposed bindings when a host wrapper replaces its aliases', () => {
    @Directive({ standalone: true })
    class ExposedDirective {
      @Input() public value?: string;
      @Output() public changed = new EventEmitter<string>();
    }

    const wrapper = {
      directive: ExposedDirective,
      inputs: ['value: exposed'],
      outputs: ['changed: exposedChange'],
    };
    @Component({
      selector: 'cache-aliases',
      standalone: true,
      template: '',
      hostDirectives: [wrapper],
    })
    class AliasesComponent {}

    const original = MockComponent(AliasesComponent);
    wrapper.inputs = ['value: renamed'];
    const inputOnly = MockComponent(AliasesComponent);
    expect(inputOnly).not.toBe(original);

    // Editing the existing output list must also invalidate the cached mock.
    wrapper.outputs[0] = 'changed: renamedChange';
    const current = MockComponent(AliasesComponent);
    expect(current).not.toBe(inputOnly);
    expect(MockComponent(AliasesComponent)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    const events: string[] = [];
    const fixture = MockRender(
      '<cache-aliases renamed="bound" (renamedChange)="record($event)"></cache-aliases>',
      { record: (event: string) => events.push(event) },
    );
    const el = ngMocks.find(fixture, 'cache-aliases');
    expect(ngMocks.get(el, ExposedDirective).value).toBe('bound');
    expect(ngMocks.input(el, 'renamed')).toBe('bound');
    expect(
      ngMocks.input<string>(el, 'exposed', undefined),
    ).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
    ngMocks.output<string>(el, 'renamedChange').emit('sent');
    expect(events).toEqual(['sent']);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    const retained = MockRender(
      '<cache-aliases exposed="original"></cache-aliases>',
    );
    const first = ngMocks.find(retained, 'cache-aliases');
    expect(ngMocks.input(first, 'exposed')).toBe('original');
    expect(ngMocks.output(first, 'exposedChange')).toBe(
      ngMocks.get(first, ExposedDirective).changed,
    );
  });

  it('uses the first directive returned by a host getter during cache comparison', () => {
    let target = FirstDirective;
    let reads = 0;
    @Component({
      selector: 'cache-host-getter',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          get directive() {
            reads += 1;
            return reads === 1 ? target : FirstDirective;
          },
          inputs: ['value: exposed'],
        },
      ],
    })
    class GetterComponent {}

    MockComponent(GetterComponent);
    // Exclude the initial compilation and count only the next lookup.
    target = SecondDirective;
    reads = 0;
    const current = MockComponent(GetterComponent);
    expect(reads).toBe(1);

    TestBed.configureTestingModule({ imports: [current] });
    const fixture = MockRender(
      '<cache-host-getter exposed="bound"></cache-host-getter>',
    );
    expect(ngMocks.findInstance(fixture, SecondDirective).value).toBe(
      'bound',
    );
    expect(
      ngMocks.findInstance(fixture, FirstDirective, undefined),
    ).toBeUndefined();
  });

  it('updates the host binding when a directive list entry changes', () => {
    const hosts = [
      { directive: FirstDirective, inputs: ['value: exposed'] },
    ];
    @Component({
      selector: 'cache-host',
      standalone: true,
      template: '',
      hostDirectives: hosts,
    })
    class TargetComponent {}

    const original = MockComponent(TargetComponent);
    expect(MockComponent(TargetComponent)).toBe(original);
    hosts[0] = {
      directive: SecondDirective,
      inputs: ['value: exposed'],
    };
    const current = MockComponent(TargetComponent);
    expect(MockComponent(TargetComponent)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    const fixture = MockRender(
      '<cache-host exposed="bound"></cache-host>',
    );
    expect(
      ngMocks.findInstance(fixture, FirstDirective, undefined),
    ).toBeUndefined();
    const host = ngMocks.findInstance(fixture, SecondDirective);
    expect(isMockOf(host, SecondDirective)).toBe(true);
    expect(host.value).toBe('bound');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    const retained = MockRender(
      '<cache-host exposed="original"></cache-host>',
    );
    expect(ngMocks.findInstance(retained, FirstDirective).value).toBe(
      'original',
    );
  });

  it('resolves a changed host target once when the wrapper stays in the list', () => {
    let target = FirstDirective;
    let reads = 0;
    @Component({
      selector: 'cache-forwarded-host',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          directive: forwardRef(() => {
            reads += 1;
            return target;
          }),
          inputs: ['value: exposed'],
        },
      ],
    })
    class ForwardedHostComponent {}

    const original = MockComponent(ForwardedHostComponent);
    target = SecondDirective;
    reads = 0;
    const current = MockComponent(ForwardedHostComponent);
    // Cache comparison and replacement must use the same target.
    expect(reads).toBe(1);
    expect(MockComponent(ForwardedHostComponent)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    const fixture = MockRender(
      '<cache-forwarded-host exposed="bound"></cache-forwarded-host>',
    );
    expect(
      ngMocks.findInstance(fixture, FirstDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstance(fixture, SecondDirective).value).toBe(
      'bound',
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    const retained = MockRender(
      '<cache-forwarded-host exposed="original"></cache-forwarded-host>',
    );
    expect(ngMocks.findInstance(retained, FirstDirective).value).toBe(
      'original',
    );
  });
});

describe('MockComponent:kept host directives', () => {
  afterEach(() => ngMocks.globalWipe(FirstDirective));

  it('keeps separate input aliases for owners of the same real directive', () => {
    const wrapper = {
      directive: FirstDirective,
      inputs: ['value: exposed'],
    };
    @Component({
      selector: 'cache-kept-host',
      standalone: true,
      template: '',
      hostDirectives: [wrapper],
    })
    class KeptHostComponent {}

    ngMocks.globalKeep(FirstDirective);
    const original = MockComponent(KeptHostComponent);
    wrapper.inputs[0] = 'value: renamed';
    const current = MockComponent(KeptHostComponent);
    expect(current).not.toBe(original);
    expect(MockComponent(KeptHostComponent)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    const fixture = MockRender(
      '<cache-kept-host renamed="current"></cache-kept-host>',
    );
    const host = ngMocks.findInstance(fixture, FirstDirective);
    expect(isMockOf(host, FirstDirective)).toBe(false);
    expect(host.value).toBe('current');

    // Both owners use the same real directive with different exposed names.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    const retained = MockRender(
      '<cache-kept-host exposed="original"></cache-kept-host>',
    );
    expect(ngMocks.findInstance(retained, FirstDirective).value).toBe(
      'original',
    );
  });
});

describe('MockBuilder:cached host directives', () => {
  it('updates input and output aliases edited in place between shallow builds', () => {
    @Directive({ standalone: true })
    class BindingDirective {
      @Input() public value?: string;
      @Output() public changed = new EventEmitter<string>();
    }

    const wrapper = {
      directive: BindingDirective,
      inputs: ['value: exposed'],
      outputs: ['changed: exposedChange'],
    };
    @Component({
      selector: 'cache-shallow-host',
      standalone: true,
      template: '',
      hostDirectives: [wrapper],
    })
    class ShallowHostComponent {}

    const builder = MockBuilder().mock(ShallowHostComponent, {
      shallow: true,
    });
    const original = builder.build();
    expect(builder.build().imports![0]).toBe(original.imports![0]);

    // Neither edit replaces the wrapper or its lists.
    wrapper.inputs[0] = 'value: renamed';
    const inputOnly = builder.build();
    expect(inputOnly.imports![0]).not.toBe(original.imports![0]);
    wrapper.outputs[0] = 'changed: renamedChange';
    const current = builder.build();
    expect(current.imports![0]).not.toBe(inputOnly.imports![0]);
    expect(builder.build().imports![0]).toBe(current.imports![0]);

    TestBed.configureTestingModule(current);
    const events: string[] = [];
    const fixture = MockRender(
      '<cache-shallow-host renamed="bound" (renamedChange)="record($event)"></cache-shallow-host>',
      { record: (event: string) => events.push(event) },
    );
    const el = ngMocks.find(fixture, 'cache-shallow-host');
    expect(ngMocks.get(el, BindingDirective).value).toBe('bound');
    expect(ngMocks.input(el, 'renamed')).toBe('bound');
    ngMocks.output<string>(el, 'renamedChange').emit('sent');
    expect(events).toEqual(['sent']);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(original);
    const retained = MockRender(
      '<cache-shallow-host exposed="original"></cache-shallow-host>',
    );
    const first = ngMocks.find(retained, 'cache-shallow-host');
    expect(ngMocks.input(first, 'exposed')).toBe('original');
    expect(ngMocks.output(first, 'exposedChange')).toBe(
      ngMocks.get(first, BindingDirective).changed,
    );
  });

  it('refreshes an exposed host name supplied by an array getter', () => {
    let alias = 'value: exposed';
    let reads = 0;
    const inputs = [alias];
    Object.defineProperty(inputs, 0, {
      get: () => {
        reads += 1;
        return alias;
      },
    });
    @Component({
      selector: 'cache-shallow-alias',
      standalone: true,
      template: '',
      hostDirectives: [{ directive: FirstDirective, inputs }],
    })
    class DynamicAliasComponent {}

    const builder = MockBuilder().mock(DynamicAliasComponent, {
      shallow: true,
    });
    builder.build();
    alias = 'value: renamed';
    reads = 0;

    // Only the new mock needs to read the name. The getter itself is unchanged.
    const current = builder.build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(current);
    const fixture = MockRender(
      '<cache-shallow-alias renamed="bound"></cache-shallow-alias>',
    );
    expect(ngMocks.findInstance(fixture, FirstDirective).value).toBe(
      'bound',
    );
  });

  it('uses the same host getter result for discovery and a shallow mock', () => {
    let reads = 0;
    @Component({
      selector: 'cache-shallow-getter',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          get directive() {
            reads += 1;
            return reads === 1 ? FirstDirective : SecondDirective;
          },
          inputs: ['value: exposed'],
        },
      ],
    })
    class ShallowGetterComponent {}

    // Let Angular compile the host before counting builder reads.
    reflectComponentType(ShallowGetterComponent);
    reads = 0;
    const metadata = MockBuilder()
      .mock(ShallowGetterComponent, { shallow: true })
      .build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<cache-shallow-getter exposed="bound"></cache-shallow-getter>',
    );
    expect(
      ngMocks.findInstance(fixture, SecondDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstance(fixture, FirstDirective).value).toBe(
      'bound',
    );
  });

  it('resolves a forwarded host directive once during a shallow build', () => {
    let reads = 0;
    @Component({
      selector: 'cache-forwarded-host',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          directive: forwardRef(() => {
            reads += 1;
            return FirstDirective;
          }),
          inputs: ['value: exposed'],
        },
      ],
    })
    class ForwardedHostComponent {}

    // Let Angular compile the host before counting builder reads.
    reflectComponentType(ForwardedHostComponent);
    reads = 0;
    const metadata = MockBuilder()
      .mock(ForwardedHostComponent, { shallow: true })
      .build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<cache-forwarded-host exposed="bound"></cache-forwarded-host>',
    );
    const host = ngMocks.findInstance(fixture, FirstDirective);
    expect(isMockOf(host, FirstDirective)).toBe(true);
    expect(host.value).toBe('bound');
  });

  it('binds the current host directive after a forwarded target changes', async () => {
    let current = FirstDirective;
    @Component({
      selector: 'cache-host',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          directive: forwardRef(() => current),
          inputs: ['value: exposed'],
        },
      ],
    })
    class TargetComponent {}

    const builder = MockBuilder().mock(TargetComponent, {
      shallow: true,
    });
    builder.build();
    current = SecondDirective;
    await builder;

    const fixture = MockRender(
      '<cache-host exposed="bound"></cache-host>',
    );
    expect(
      ngMocks.findInstance(fixture, FirstDirective, undefined),
    ).toBeUndefined();
    const host = ngMocks.findInstance(fixture, SecondDirective);
    expect(isMockOf(host, SecondDirective)).toBe(true);
    expect(host.value).toBe('bound');
  });
});
