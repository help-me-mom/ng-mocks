import { Component, Directive, Input, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from '../mock-helper/mock-helper';

import captureInitialBinding from './func.capture-initial-binding';
import { MockRender } from './mock-render';

describe('func.create-wrapper:initial binding', () => {
  it('allows the signal query to miss an undeclared directive', () => {
    @Directive({ selector: 'div', standalone: true })
    class AbsentDirective {
      // Supply the metadata the root runner does not compile from input().
      @Input({ isSignal: true } as never)
      public readonly title = input('initial');
    }

    // The native title property still accepts the generated binding.
    const fixture = MockRender(AbsentDirective);
    expect(fixture.point.nativeElement.tagName).toBe('DIV');
    expect(fixture.componentInstance.title).toBeNull();
  });

  it('applies the last write when the binding returns to its initial value before detection', () => {
    let calls = 0;
    @Component({
      selector: 'target-initial-input',
      standalone: true,
      template: '',
    })
    class TargetComponent {
      // Angular allocates extra binding slots for class and style.
      @Input('class') public css: string | null = null;

      // Supply the metadata the root runner does not compile from input().
      @Input({ isSignal: true } as never)
      public readonly count = input(3, {
        transform: (value: number) => {
          calls += 1;
          return value * 2;
        },
      });
    }

    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent);
    expect(fixture.point.componentInstance.count()).toBe(3);
    fixture.componentRef.setInput('count', 4);
    fixture.componentRef.setInput('count', 3);
    fixture.detectChanges();

    expect(fixture.point.componentInstance.count()).toBe(6);
    expect(fixture.point.componentInstance.css).toBeNull();
    expect(calls).toBe(1);
  });

  it('passes a replacement getter to both signals even when it returns the owner default', () => {
    // The root runner needs explicit signal metadata for the owner and host.
    @Directive({ standalone: true })
    class HostDirective {
      @Input({ isSignal: true } as never)
      public readonly source = input(5);
    }

    const writes: number[] = [];
    @Component({
      selector: 'target-initial-getter',
      standalone: true,
      template: '',
      hostDirectives: [
        { directive: HostDirective, inputs: ['source: count'] },
      ],
    })
    class TargetComponent {
      @Input({ isSignal: true } as never)
      public readonly count = input(3, {
        transform: (value: number) => {
          writes.push(value);
          return value * 2;
        },
      });
    }

    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent, undefined, false);
    expect(fixture.componentInstance.count).toBe(3);
    ngMocks.stubMember(
      fixture.componentInstance,
      'count',
      () => 3,
      'get',
    );
    fixture.detectChanges();

    expect(fixture.point.componentInstance.count()).toBe(6);
    expect(fixture.point.injector.get(HostDirective).source()).toBe(
      3,
    );
    expect(writes).toEqual([3]);
  });

  it('accepts a deleted binding after an early signal read', () => {
    @Component({
      selector: 'target-deleted-binding',
      standalone: true,
      template: '',
    })
    class TargetComponent {
      @Input({ isSignal: true } as never)
      public readonly count = input<number | undefined>(3);
    }

    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent, undefined, false);
    expect(fixture.componentInstance.count).toBe(3);
    Reflect.deleteProperty(fixture.componentInstance, 'count');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.count()).toBeUndefined();
  });

  describe('inherited signal aliases', () => {
    const writes: number[] = [];
    const transform = (value: number) => {
      writes.push(value);
      return value * 2;
    };

    // The root runner needs explicit signal metadata for both aliases.
    @Directive({ standalone: true })
    class BaseDirective {
      @Input({ alias: 'baseValue', isSignal: true } as never)
      public readonly value = input(3, { transform });
    }

    @Component({
      selector: 'target-inherited-input',
      standalone: true,
      template: '',
    })
    class TargetComponent extends BaseDirective {
      @Input({ alias: 'childValue', isSignal: true } as never)
      public override readonly value = input(3, { transform });
    }

    beforeEach(() => {
      writes.length = 0;
      TestBed.configureTestingModule({ imports: [TargetComponent] });
    });

    it('transforms a child write after an early read of the base alias', () => {
      const fixture = MockRender(TargetComponent, undefined, false);
      expect(
        Reflect.get(fixture.componentInstance, 'baseValue'),
      ).toBe(3);
      fixture.componentRef.setInput('childValue', 7);
      fixture.detectChanges();

      expect(fixture.point.componentInstance.value()).toBe(14);
      expect(writes).toEqual([7]);
    });

    it('leaves the initializer untransformed after reading both aliases', () => {
      const fixture = MockRender(TargetComponent, undefined, false);
      // Read the aliases in reverse binding order before writing to the base.
      expect(
        Reflect.get(fixture.componentInstance, 'baseValue'),
      ).toBe(3);
      expect(
        Reflect.get(fixture.componentInstance, 'childValue'),
      ).toBe(3);
      fixture.componentRef.setInput('baseValue', 7);
      fixture.detectChanges();

      expect(fixture.point.componentInstance.value()).toBe(14);
      expect(writes).toEqual([7]);
    });

    it('preserves both defaults when one host alias also binds the owner', () => {
      @Directive({ standalone: true })
      class HostDirective extends BaseDirective {
        @Input({ alias: 'childValue', isSignal: true } as never)
        public override readonly value = input(5, { transform });
      }

      @Component({
        selector: 'target-inherited-host-input',
        standalone: true,
        template: '',
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['childValue', 'baseValue'],
          },
        ],
      })
      class OwnerComponent {
        @Input({ isSignal: true } as never)
        public readonly childValue = input(4, { transform });
      }

      TestBed.configureTestingModule({ imports: [OwnerComponent] });
      const fixture = MockRender(OwnerComponent);
      const owner = fixture.point.componentInstance;
      const host = fixture.point.injector.get(HostDirective);
      expect(owner.childValue()).toBe(4);
      expect(host.value()).toBe(5);
      expect(writes).toEqual([]);

      // The first explicit write through each alias matches its initializer.
      fixture.componentRef.setInput('baseValue', 5);
      fixture.detectChanges();
      expect(owner.childValue()).toBe(4);
      expect(host.value()).toBe(10);
      expect(writes).toEqual([5]);

      fixture.componentRef.setInput('childValue', 4);
      fixture.detectChanges();
      expect(owner.childValue()).toBe(8);
      expect(host.value()).toBe(8);
      expect(writes).toEqual([5, 4, 4]);
    });
  });

  // Real fixtures cannot supply incompatible Ivy layouts or an already replaced binding.
  it('skips an opaque view that does not expose binding slots', () => {
    expect(captureInitialBinding({}, 'initial')).toBeUndefined();
  });

  it('leaves a view without a blueprint intact', () => {
    const view = [
      null,
      { bindingStartIndex: 2, expandoStartIndex: 3 },
      'initial',
    ];
    expect(captureInitialBinding(view, 'initial')).toBeUndefined();
    expect(view[2]).toBe('initial');
  });

  it('skips a view with no updated binding', () => {
    const blueprint = [null, null, 'initial', 'other'];
    const view = [
      null,
      { bindingStartIndex: 2, expandoStartIndex: 4, blueprint },
      'initial',
      'other',
    ];
    expect(captureInitialBinding(view, 'initial')).toBeUndefined();
    expect(view[2]).toBe('initial');
    expect(view[3]).toBe('other');
  });

  it('preserves a binding that has already changed', () => {
    const view = [
      null,
      { bindingStartIndex: 2, expandoStartIndex: 3, blueprint: [] },
      'initial',
    ];
    const reset = captureInitialBinding(view, 'initial');
    expect(reset).toBeDefined();
    view[2] = 'updated';
    reset?.();
    expect(view[2]).toBe('updated');
  });
});
