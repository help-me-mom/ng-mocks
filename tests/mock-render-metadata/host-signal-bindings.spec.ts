import {
  Component,
  Directive,
  forwardRef,
  input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockDirective,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

let transforms = 0;

@Directive({ standalone: true })
class HostDirective {
  public readonly value = input(7, {
    alias: 'original',
    transform: (value: string) => {
      transforms += 1;

      return Number(value) * 2;
    },
  });
}

@Component({
  selector: 'target-host-signal-bindings',
  standalone: true,
  template: '',
  hostDirectives: [
    { directive: HostDirective, inputs: ['original: publicValue'] },
  ],
})
class TargetComponent {
  public readonly value = 'component';
}

@Directive({ standalone: true })
class AlternateHostDirective {
  public readonly value = input(11, { alias: 'original' });
}

@Directive({ standalone: true })
class OtherDirective {
  public readonly other = input('other');
}

@Component({
  selector: 'shared-host-signals',
  standalone: true,
  template: '',
  hostDirectives: [
    { directive: HostDirective, inputs: ['original: shared'] },
    { directive: OtherDirective, inputs: ['other: shared'] },
  ],
})
class SharedComponent {}

@Component({
  selector: 'owner-host-signals',
  standalone: true,
  template: '',
  hostDirectives: [
    { directive: HostDirective, inputs: ['original: shared'] },
  ],
})
class OwnerComponent {
  public readonly shared = input('initial', {
    transform: (value: string) => value.toUpperCase(),
  });
}

@Directive({ selector: '[target]', standalone: true })
class TargetDirective {
  public readonly target = input('private');
}

@Directive({
  selector: '[target]',
  standalone: true,
  hostDirectives: [TargetDirective],
})
class SiblingDirective {}

@Component({
  selector: 'late-signal',
  standalone: true,
  template: '',
})
class LateComponent {
  public readonly value = input('initial');
}

describe('mock-render-metadata:host-signal-bindings', () => {
  // The root TypeScript runner does not compile signal inputs.
  const definition = (
    HostDirective as typeof HostDirective & {
      ɵdir?: { inputs?: { original?: unknown } };
    }
  ).ɵdir;
  if (!definition?.inputs?.original) {
    it('needs compiled signal input metadata', () => {
      expect(definition?.inputs?.original).toBeFalsy();
    });

    return;
  }

  beforeEach(() => {
    transforms = 0;
  });

  it('ignores a private real directive when the bound signal is mocked after factory creation', () => {
    const render = MockRenderFactory(TargetDirective, undefined, {
      configureTestBed: false,
    });
    // Keep the private real host separate from the public mock registration.
    TestBed.configureTestingModule({ imports: [SiblingDirective] });
    TestBed.configureTestingModule({
      imports: [MockDirective(TargetDirective)],
    });
    const fixture = render();

    expect(ngMocks.input(fixture.point, 'target')).toBeUndefined();
    expect(fixture.point.componentInstance.target()).toBeUndefined();
  });

  it('keeps the direct mock initializer when a sibling exposes the same signal', () => {
    const render = MockRenderFactory(TargetDirective, undefined, {
      configureTestBed: false,
    });
    TestBed.configureTestingModule({
      imports: [SiblingDirective],
    }).overrideDirective(SiblingDirective, {
      set: {
        hostDirectives: [
          { directive: TargetDirective, inputs: ['target'] },
        ],
      },
    });
    TestBed.configureTestingModule({
      imports: [MockDirective(TargetDirective)],
    });
    const fixture = render();

    expect(fixture.point.componentInstance.target()).toBeUndefined();
    fixture.componentRef.setInput('target', 'next');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.target()).toBe('next');
  });

  it('ignores a private mock when the real signal is bound after reset', () => {
    const mock = MockDirective(TargetDirective);
    TestBed.configureTestingModule({ imports: [mock] });
    const render = MockRenderFactory(TargetDirective, undefined, {
      configureTestBed: false,
    });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TargetDirective, SiblingDirective],
    }).overrideDirective(SiblingDirective, {
      set: { hostDirectives: [mock] },
    });
    const fixture = render();

    expect(ngMocks.input(fixture.point, 'target')).toBe('private');
    expect(fixture.point.componentInstance.target()).toBe('private');
  });

  it('reads the real signal when an override makes the original mock private', () => {
    const mock = MockDirective(HostDirective);
    TestBed.configureTestingModule({
      imports: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: {
        hostDirectives: [
          { directive: mock, inputs: ['original: publicValue'] },
        ],
      },
    });
    const render = MockRenderFactory(TargetComponent, undefined, {
      configureTestBed: false,
    });
    TestBed.overrideComponent(TargetComponent, {
      set: {
        hostDirectives: [
          mock,
          {
            directive: HostDirective,
            inputs: ['original: publicValue'],
          },
        ],
      },
    });
    const fixture = render();

    expect(ngMocks.input(fixture.point, 'publicValue')).toBe(7);
    expect(transforms).toBe(0);
  });

  it('reads the mock signal when an override makes the original host private', () => {
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const render = MockRenderFactory(TargetComponent, undefined, {
      configureTestBed: false,
    });
    TestBed.overrideComponent(TargetComponent, {
      set: {
        hostDirectives: [
          HostDirective,
          {
            directive: MockDirective(HostDirective),
            inputs: ['original: publicValue'],
          },
        ],
      },
    });
    const fixture = render();

    expect(
      ngMocks.input(fixture.point, 'publicValue'),
    ).toBeUndefined();
    expect(transforms).toBe(0);
  });

  it('keeps distinct initializers when a mock and its real host expose the same signal', () => {
    const mock = MockDirective(HostDirective);
    TestBed.configureTestingModule({
      imports: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: {
        hostDirectives: [
          { directive: mock, inputs: ['original: publicValue'] },
          {
            directive: HostDirective,
            inputs: ['original: publicValue'],
          },
        ],
      },
    });
    const fixture = MockRender(TargetComponent);
    expect(
      ngMocks.input(fixture.point, 'publicValue'),
    ).toBeUndefined();
    expect(transforms).toBe(0);

    fixture.componentRef.setInput('publicValue', '4');
    fixture.detectChanges();
    expect(ngMocks.input(fixture.point, 'publicValue')).toBe('4');
    expect(transforms).toBe(1);
  });

  it('reads the mock signal when an override removes its source provider', () => {
    const mock = MockComponent(LateComponent);
    TestBed.configureTestingModule({
      imports: [mock],
    }).overrideComponent(mock, {
      set: { providers: [] },
    });
    const fixture = MockRender(mock);
    expect(fixture.point.componentInstance.value()).toBeUndefined();
  });

  it('keeps the installed injector for a mocked signal without explicit bindings', () => {
    class Dependency {}
    const render = MockRenderFactory(LateComponent);
    render.configureTestBed();
    TestBed.configureTestingModule({
      imports: [MockComponent(LateComponent)],
      providers: [
        { provide: Dependency, useFactory: () => new Dependency() },
      ],
    });
    const before = ngMocks.get(Dependency);
    const fixture = render();
    expect(fixture.debugElement.injector.get(Dependency)).toBe(
      before,
    );
    fixture.componentRef.setInput('value', 'bound');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.value()).toBe('bound');
  });

  it('keeps the installed wrapper for a mocked host without explicit bindings', () => {
    const render = MockRenderFactory(TargetComponent);
    render.configureTestBed();
    const wrapper = render.declaration;
    TestBed.configureTestingModule({
      imports: [MockComponent(TargetComponent)],
    });
    const fixture = render();
    expect(render.declaration).toBe(wrapper);
    fixture.componentRef.setInput('publicValue', 'bound');
    fixture.detectChanges();
    expect(ngMocks.input(fixture.point, 'publicValue')).toBe('bound');
    expect(transforms).toBe(0);
  });

  it('retains the installed wrapper when an explicit signal binding receives a mock', () => {
    const render = MockRenderFactory(LateComponent, ['value']);
    render.configureTestBed();
    const wrapper = render.declaration;
    TestBed.configureTestingModule({
      imports: [MockComponent(LateComponent)],
    });
    const fixture = render({ value: 'bound' });

    expect(render.declaration).toBe(wrapper);
    expect(fixture.point.componentInstance.value()).toBe('bound');
  });

  it('retains the installed wrapper for an explicit input on a mocked host', () => {
    const render = MockRenderFactory(TargetComponent, [
      'publicValue',
    ]);
    render.configureTestBed();
    const wrapper = render.declaration;
    TestBed.configureTestingModule({
      imports: [MockComponent(TargetComponent)],
    });
    const fixture = render({ publicValue: '5' });

    expect(render.declaration).toBe(wrapper);
    // The mocked signal receives the binding without running its original transform.
    expect(ngMocks.input(fixture.point, 'publicValue')).toBe('5');
    expect(transforms).toBe(0);
  });

  describe('shared with owner', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({ imports: [OwnerComponent] });
    });

    it('preserves owner and host defaults in TestBed', () => {
      const fixture = TestBed.createComponent(OwnerComponent);
      fixture.detectChanges();

      expect(fixture.componentInstance.shared()).toBe('initial');
      expect(
        fixture.debugElement.injector.get(HostDirective).value(),
      ).toBe(7);
      expect(transforms).toBe(0);
    });

    it('preserves owner and host defaults until a shared binding changes', () => {
      const fixture = MockRender(OwnerComponent);
      const host = ngMocks.findInstance(fixture, HostDirective);

      expect(fixture.point.componentInstance.shared()).toBe(
        'initial',
      );
      expect(host.value()).toBe(7);
      expect(transforms).toBe(0);

      fixture.componentRef.setInput('shared', '5');
      fixture.detectChanges();

      expect(fixture.point.componentInstance.shared()).toBe('5');
      expect(host.value()).toBe(10);
      expect(transforms).toBe(1);
    });

    it('applies an explicit value to owner and host', () => {
      const fixture = MockRender(OwnerComponent, { shared: '5' });

      expect(fixture.point.componentInstance.shared()).toBe('5');
      expect(
        ngMocks.findInstance(fixture, HostDirective).value(),
      ).toBe(10);
      expect(transforms).toBe(1);
    });
  });

  describe('shared public alias', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({ imports: [SharedComponent] });
    });

    it('preserves two host initializers in TestBed', () => {
      const fixture = TestBed.createComponent(SharedComponent);
      fixture.detectChanges();

      expect(
        fixture.debugElement.injector.get(HostDirective).value(),
      ).toBe(7);
      expect(
        fixture.debugElement.injector.get(OtherDirective).other(),
      ).toBe('other');
      expect(transforms).toBe(0);
    });

    it('preserves two host initializers until the shared alias changes', () => {
      const fixture = MockRender(SharedComponent);
      const host = ngMocks.findInstance(fixture, HostDirective);
      const other = ngMocks.findInstance(fixture, OtherDirective);

      expect(host.value()).toBe(7);
      expect(other.other()).toBe('other');
      expect(transforms).toBe(0);

      fixture.componentRef.setInput('shared', '4');
      fixture.detectChanges();

      expect(host.value()).toBe(8);
      expect(other.other()).toBe('4');
      expect(transforms).toBe(1);
    });

    it('applies a shared explicit value to both hosts', () => {
      const fixture = MockRender(SharedComponent, { shared: '5' });

      expect(
        ngMocks.findInstance(fixture, HostDirective).value(),
      ).toBe(10);
      expect(
        ngMocks.findInstance(fixture, OtherDirective).other(),
      ).toBe('5');
      expect(transforms).toBe(1);
    });
  });

  it('reads the host initializer without resolving a provider for its token', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: {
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

    const fixture = MockRender(TargetComponent);
    expect(ngMocks.input(fixture.point, 'publicValue')).toBe(7);
    expect(transforms).toBe(0);
    expect(calls).toBe(0);

    fixture.componentRef.setInput('publicValue', '5');
    fixture.detectChanges();
    expect(ngMocks.input(fixture.point, 'publicValue')).toBe(10);
    expect(transforms).toBe(1);
    // The injector still supplies a separate instance with its own default.
    expect(fixture.point.injector.get(HostDirective).value()).toBe(7);
    expect(calls).toBe(1);
  });

  describe('provider for the owner token', () => {
    let calls = 0;

    beforeEach(() => {
      calls = 0;
      TestBed.configureTestingModule({
        imports: [OwnerComponent],
      }).overrideComponent(OwnerComponent, {
        set: {
          providers: [
            {
              provide: OwnerComponent,
              useFactory: () => {
                calls += 1;

                return new OwnerComponent();
              },
            },
          ],
        },
      });
    });

    it('preserves the rendered owner initializer without resolving its provider', () => {
      const fixture = MockRender(OwnerComponent);
      const owner = fixture.point.componentInstance;

      expect(owner.shared()).toBe('initial');
      expect(calls).toBe(0);
      expect(fixture.point.injector.get(OwnerComponent)).not.toBe(
        owner,
      );
      expect(calls).toBe(1);
    });

    it('applies an explicit binding without resolving the owner provider', () => {
      const fixture = MockRender(OwnerComponent, { shared: '5' });

      expect(fixture.point.componentInstance.shared()).toBe('5');
      expect(
        ngMocks.findInstance(fixture, HostDirective).value(),
      ).toBe(10);
      expect(transforms).toBe(1);
      expect(calls).toBe(0);
    });
  });

  describe('removed host', () => {
    let calls = 0;

    beforeEach(() => {
      calls = 0;
      TestBed.configureTestingModule({
        imports: [TargetComponent],
      }).overrideComponent(TargetComponent, {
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
    });

    it('leaves the replacement provider lazy in TestBed', () => {
      TestBed.createComponent(TargetComponent).detectChanges();
      expect(calls).toBe(0);
    });

    it('leaves the replacement provider lazy in MockRender', () => {
      MockRender(TargetComponent);
      expect(calls).toBe(0);
    });
  });

  it('uses the current signal host when its forwarded target changes under the same alias', () => {
    let target: typeof AlternateHostDirective | typeof HostDirective =
      AlternateHostDirective;
    const host = {
      directive: forwardRef(() => target),
      inputs: ['original: publicValue'],
    };
    TestBed.configureTestingModule({
      imports: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: { hostDirectives: [host] },
    });
    const render = MockRenderFactory(TargetComponent, undefined, {
      configureTestBed: false,
    });
    const original = render.declaration;

    // The exposure is unchanged, but the wrapper must query the new host for its initializer.
    target = HostDirective;
    const fixture = render();
    const current = ngMocks.findInstance(fixture, HostDirective);
    expect(render.declaration).not.toBe(original);
    expect(MockRenderFactory(TargetComponent).declaration).toBe(
      render.declaration,
    );
    expect(
      ngMocks.findInstance(
        fixture,
        AlternateHostDirective,
        undefined,
      ),
    ).toBeUndefined();
    expect(current.value()).toBe(7);
    expect(transforms).toBe(0);

    fixture.componentRef.setInput('publicValue', '4');
    fixture.detectChanges();
    expect(current.value()).toBe(8);
    expect(transforms).toBe(1);
  });

  it('updates the wrapper bindings when TestBed renames a host input', () => {
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    // Cache the wrapper with the original exposure before the override.
    const original = MockRenderFactory(TargetComponent, undefined, {
      configureTestBed: false,
    });
    TestBed.overrideComponent(TargetComponent, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['original: renamed'] },
        ],
      },
    });

    const current = MockRenderFactory(TargetComponent);
    expect(current.declaration).not.toBe(original.declaration);
    expect(MockRenderFactory(TargetComponent).declaration).toBe(
      current.declaration,
    );

    const fixture = current();
    fixture.componentRef.setInput('renamed', '5');
    fixture.detectChanges();

    expect(ngMocks.findInstance(fixture, HostDirective).value()).toBe(
      10,
    );
    expect(transforms).toBe(1);
  });
});
