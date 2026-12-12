import { Component, Directive, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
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
  selector: 'target-host-signals',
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

describe('mock-render-metadata:host-signals', () => {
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

  describe('single host', () => {
    beforeEach(() => MockBuilder([TargetComponent, HostDirective]));

    it('preserves the host initializer until a public binding changes', () => {
      const fixture = MockRender(TargetComponent);
      const directive = ngMocks.findInstance(fixture, HostDirective);
      expect(directive.value()).toBe(7);
      expect(fixture.componentInstance.value).toBe('component');
      expect(transforms).toBe(0);

      fixture.componentRef.setInput('publicValue', '4');
      fixture.detectChanges();
      expect(directive.value()).toBe(8);
      expect(transforms).toBe(1);
    });

    it('transforms an explicit binding once', () => {
      const fixture = MockRender(TargetComponent, {
        publicValue: '5',
      });
      expect(
        ngMocks.findInstance(fixture, HostDirective).value(),
      ).toBe(10);
      expect(transforms).toBe(1);
    });
  });
});
