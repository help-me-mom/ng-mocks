import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class FirstDirective {
  @Input() public value?: string;
}

@Directive({ standalone: true })
class SecondDirective {}

@Component({
  standalone: true,
  template: '',
  hostDirectives: [
    { directive: FirstDirective, inputs: ['value: exposed'] },
  ],
})
class HostComponent {}

@Directive({ standalone: true, hostDirectives: [FirstDirective] })
class RelayDirective {}

@Component({
  selector: 'nested-host',
  standalone: true,
  template: '',
  hostDirectives: [RelayDirective],
})
class NestedComponent {}

/**
 * A previous build could leave a host directive excluded or mocked in a later configuration.
 * Check direct and nested hosts when switching between keep, mock, exclude and shallow rendering.
 * Preserve exposed input aliases and any host that TestBed adds between configurations.
 */
describe('MockBuilder:host configurations', () => {
  afterEach(ngMocks.reset);

  it('keeps an exposed host on a mocked component', () => {
    const config = MockBuilder()
      .mock(HostComponent)
      .keep(FirstDirective)
      .build();
    TestBed.configureTestingModule(config);
    const fixture = TestBed.createComponent(config.imports![0]);
    fixture.componentRef.setInput('exposed', 'next');
    fixture.detectChanges();
    const first = ngMocks.get(fixture.debugElement, FirstDirective);
    expect(first.value).toBe('next');
    expect(isMockOf(first, FirstDirective)).toBe(false);
  });

  it('keeps an exposed host on a mock after excluding it on the real component', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .exclude(FirstDirective)
        .build(),
    );
    const config = MockBuilder()
      .mock(HostComponent)
      .keep(FirstDirective)
      .build();
    TestBed.configureTestingModule(config);
    const fixture = TestBed.createComponent(config.imports![0]);
    fixture.componentRef.setInput('exposed', 'next');
    fixture.detectChanges();
    const first = ngMocks.get(fixture.debugElement, FirstDirective);
    expect(first.value).toBe('next');
    expect(isMockOf(first, FirstDirective)).toBe(false);
  });

  it('keeps both host levels in a shallow setup', () => {
    TestBed.configureTestingModule(
      MockBuilder(NestedComponent).build(),
    );
    const node =
      TestBed.createComponent(NestedComponent).debugElement;
    expect(
      isMockOf(ngMocks.get(node, RelayDirective), RelayDirective),
    ).toBe(true);
    expect(
      isMockOf(ngMocks.get(node, FirstDirective), FirstDirective),
    ).toBe(true);
  });

  it('mocks a nested host after excluding it on the real directive', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(NestedComponent)
        .keep(RelayDirective)
        .exclude(FirstDirective)
        .build(),
    );
    TestBed.configureTestingModule(
      MockBuilder(NestedComponent).build(),
    );
    const node =
      TestBed.createComponent(NestedComponent).debugElement;
    expect(
      isMockOf(ngMocks.get(node, RelayDirective), RelayDirective),
    ).toBe(true);
    expect(
      isMockOf(ngMocks.get(node, FirstDirective), FirstDirective),
    ).toBe(true);
  });

  it('restores a kept host after excluding it', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .exclude(FirstDirective)
        .build(),
    );
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).keep(FirstDirective).build(),
    );
    const node = TestBed.createComponent(HostComponent).debugElement;
    expect(
      isMockOf(ngMocks.get(node, FirstDirective), FirstDirective),
    ).toBe(false);
  });

  it('mocks the original host in a shallow setup after excluding it', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .exclude(FirstDirective)
        .build(),
    );
    TestBed.configureTestingModule(
      MockBuilder(HostComponent).build(),
    );
    const node = TestBed.createComponent(HostComponent).debugElement;
    expect(
      isMockOf(ngMocks.get(node, FirstDirective), FirstDirective),
    ).toBe(true);
  });

  it('restores a kept host directive after mocking it', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).mock(FirstDirective).build(),
    );
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).keep(FirstDirective).build(),
    );
    const node = TestBed.createComponent(HostComponent).debugElement;
    expect(
      isMockOf(ngMocks.get(node, FirstDirective), FirstDirective),
    ).toBe(false);
  });

  it('preserves a host added between configurations', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).mock(FirstDirective).build(),
    );
    TestBed.overrideComponent(HostComponent, {
      add: { hostDirectives: [SecondDirective] },
    });
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .keep(FirstDirective)
        .mock(SecondDirective)
        .build(),
    );
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('exposed', 'next');
    fixture.detectChanges();
    const first = ngMocks.get(fixture.debugElement, FirstDirective);
    expect(first.value).toBe('next');
    expect(isMockOf(first, FirstDirective)).toBe(false);
    expect(
      isMockOf(
        ngMocks.get(fixture.debugElement, SecondDirective),
        SecondDirective,
      ),
    ).toBe(true);
  });
});
