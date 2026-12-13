import { CommonModule } from '@angular/common';
import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockDirective,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Directive({ standalone: true })
class DecorationDirective {
  @Input() public label = '';
}

@Directive({
  standalone: true,
  hostDirectives: [
    { directive: DecorationDirective, inputs: ['label: title'] },
  ],
})
class BaseDirective {}

@Directive({ standalone: true })
class LocalDirective {}

@Component({
  selector: 'target-host-inheritance',
  standalone: true,
  hostDirectives: [LocalDirective],
  template: '',
})
class TargetComponent extends BaseDirective {}

@Directive({ selector: '[derivedHost]', standalone: true })
class TargetDirective extends BaseDirective {}

describe('MockComponent:host-directive-inheritance', () => {
  it('keeps the original and inherited directives on a real owner', () => {
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(
      '<target-host-inheritance title="real"></target-host-inheritance>',
    );
    expect(
      ngMocks.findInstance(fixture, DecorationDirective).label,
    ).toBe('real');
    expect(
      ngMocks.findInstances(fixture, LocalDirective).length,
    ).toBe(1);
  });

  it('excludes the inherited host of a kept component until TestBed resets', async () => {
    await MockBuilder(TargetComponent)
      .keep(LocalDirective)
      .exclude(DecorationDirective);
    const fixture = MockRender(
      '<target-host-inheritance title="ignored"></target-host-inheritance>',
    );
    const el = ngMocks.find(fixture, TargetComponent);
    expect(
      ngMocks.get(el, DecorationDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.input(el, 'title', undefined)).toBeUndefined();
    expect(
      isMockOf(ngMocks.get(el, LocalDirective), LocalDirective),
    ).toBe(false);
    TestBed.resetTestingModule();

    // The base class and its derived component must retain the original binding.
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const restored = MockRender(
      '<target-host-inheritance title="restored"></target-host-inheritance>',
    );
    const host = ngMocks.findInstance(restored, DecorationDirective);
    expect(isMockOf(host, DecorationDirective)).toBe(false);
    expect(host.label).toBe('restored');
  });

  it('drops the inherited binding from the render wrapper when the host is excluded', async () => {
    const original = MockRenderFactory(TargetComponent, ['title'], {
      configureTestBed: false,
    });
    await MockBuilder(TargetComponent).exclude(DecorationDirective);
    const current = MockRenderFactory(TargetComponent, ['title']);
    expect(current.declaration).not.toBe(original.declaration);
    const fixture = current({ title: 'ignored' });

    // A stale binding would set the native title property after the host disappeared.
    expect(fixture.point.nativeElement.title).toBe('');
    expect(
      ngMocks.get(fixture.point, DecorationDirective, undefined),
    ).toBeUndefined();
  });

  it('mocks the inherited and local directives on a component', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(TargetComponent)],
    });
    const fixture = MockRender(
      '<target-host-inheritance title="mock"></target-host-inheritance>',
    );
    const decoration = ngMocks.findInstance(
      fixture,
      DecorationDirective,
    );
    expect(isMockOf(decoration, DecorationDirective)).toBe(true);
    expect(decoration.label).toBe('mock');
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, LocalDirective),
        LocalDirective,
      ),
    ).toBe(true);
  });

  it('retains the inherited binding when TestBed reconfigures a mock', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(TargetComponent), CommonModule],
    });
    const fixture = MockRender(TargetComponent, { title: 'mixed' });
    const decoration = ngMocks.findInstance(
      fixture,
      DecorationDirective,
    );
    expect(isMockOf(decoration, DecorationDirective)).toBe(true);
    expect(decoration.label).toBe('mixed');
  });

  it('mocks the inherited directive on a directive', () => {
    TestBed.configureTestingModule({
      imports: [MockDirective(TargetDirective)],
    });
    const fixture = MockRender(
      '<div derivedHost title="mock"></div>',
    );
    const decoration = ngMocks.findInstance(
      fixture,
      DecorationDirective,
    );
    expect(isMockOf(decoration, DecorationDirective)).toBe(true);
    expect(decoration.label).toBe('mock');
  });
});
