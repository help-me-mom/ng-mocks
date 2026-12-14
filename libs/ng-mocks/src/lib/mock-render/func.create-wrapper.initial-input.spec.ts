import { Component, Directive, Input, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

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

  // Real fixtures cannot supply incompatible Ivy layouts or an already replaced binding.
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
