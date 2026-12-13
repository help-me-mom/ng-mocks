import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isNgDef, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class Decoration {
  @Input() public label = '';
}

@Directive({
  standalone: true,
  hostDirectives: [
    { directive: Decoration, inputs: ['label: title'] },
  ],
})
class Base {}

@Directive({ standalone: true })
class Local {}

@Component({
  selector: 'target-unreflected',
  standalone: true,
  hostDirectives: [Local],
  template: '',
})
class UnreflectedComponent extends Base {}

@Component({
  selector: 'target-reflected',
  standalone: true,
  hostDirectives: [Local],
  template: '',
})
class ReflectedComponent extends Base {}

describe('MockComponent:inherited-host-overrides', () => {
  it('keeps the inherited host after removing the local host before reflection', () => {
    TestBed.configureTestingModule({
      imports: [UnreflectedComponent],
    }).overrideComponent(UnreflectedComponent, {
      set: { hostDirectives: [] },
    });
    const fixture = TestBed.createComponent(UnreflectedComponent);
    fixture.componentRef.setInput('title', 'bound');
    fixture.detectChanges();
    const el = fixture.debugElement;
    expect(el.injector.get(Decoration).label).toBe('bound');
    expect(ngMocks.get(el, Local, null)).toBeNull();
    expect(ngMocks.input(el, 'title', null)).toBe('bound');
  });

  it('keeps the inherited host after removing the local host after reflection', () => {
    expect(isNgDef(ReflectedComponent, 'c')).toBe(true);
    TestBed.configureTestingModule({
      imports: [ReflectedComponent],
    }).overrideComponent(ReflectedComponent, {
      set: { hostDirectives: [] },
    });
    const fixture = TestBed.createComponent(ReflectedComponent);
    fixture.componentRef.setInput('title', 'bound');
    fixture.detectChanges();
    const el = fixture.debugElement;
    expect(el.injector.get(Decoration).label).toBe('bound');
    expect(ngMocks.get(el, Local, null)).toBeNull();
    expect(ngMocks.input(el, 'title', null)).toBe('bound');
  });
});
