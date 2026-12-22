import { Component, Directive, Input, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender } from './mock-render';

/**
 * An inherited signal can have two aliases, one of which also selects a component.
 * The root runner needs explicit signal metadata to verify the first write through
 * the generated selector in mock-render-metadata/host-selector-input.
 */
describe('func.create-wrapper:inherited selector input', () => {
  it('applies each write once when the selector alias shares a signal', () => {
    const writes: string[] = [];
    @Directive({ standalone: true })
    class BaseAction {
      @Input({ alias: 'appearance', isSignal: true } as never)
      public readonly kind = input('initial');
    }

    @Component({
      selector: '[variant="primary"]',
      standalone: true,
      template: '{{ kind() }}',
    })
    class PrimaryAction extends BaseAction {
      @Input({ alias: 'variant', isSignal: true } as never)
      public override readonly kind = input('initial', {
        transform: (value: string) => {
          writes.push(value);
          return value;
        },
      });
    }

    @Component({
      selector: '[variant]:not([variant="primary"])',
      standalone: true,
      template: 'Other',
    })
    class OtherAction {
      public otherActionInheritedSignal(): void {}
    }

    TestBed.configureTestingModule({
      imports: [PrimaryAction, OtherAction],
    });
    const fixture = MockRender(PrimaryAction, undefined, false);
    fixture.componentRef.setInput('variant', 'primary');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.kind()).toBe('primary');
    expect(writes).toEqual(['primary']);
    fixture.componentRef.setInput('appearance', 'secondary');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.kind()).toBe('secondary');
    expect(writes).toEqual(['primary', 'secondary']);
  });
});
