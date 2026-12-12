import { Component, Directive, input } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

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

    return MockBuilder([TargetComponent, HostDirective]);
  });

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
    const fixture = MockRender(TargetComponent, { publicValue: '5' });
    expect(ngMocks.findInstance(fixture, HostDirective).value()).toBe(
      10,
    );
    expect(transforms).toBe(1);
  });
});
