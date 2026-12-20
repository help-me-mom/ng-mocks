import {
  Component,
  Directive,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'host-cold-15340',
  ['standalone' as never]: false,
  template: '',
})
class HostComponent {}

@Component({
  selector: 'target-cold-15340',
  ['standalone' as never]: false,
  template: '',
})
class TargetComponent {}

@Directive({
  selector: '[targetCold15340]',
  ['standalone' as never]: false,
})
class TargetDirective {}

@NgModule({})
class TargetModule {}

@Pipe({ name: 'cold15340', ['standalone' as never]: false })
class TargetPipe implements PipeTransform {
  public transform(value: string) {
    return value;
  }
}

@NgModule({ declarations: [TargetPipe], exports: [TargetPipe] })
class ProbeModule {}

/**
 * The first lookup could disagree with later lookups or reuse a live fixture's
 * declaration. Check component, directive and module identity across builders,
 * fixture destruction and a failing teardown.
 * @see https://github.com/help-me-mom/ng-mocks/issues/15340
 */
describe('issue-15340:cold-declarations', () => {
  beforeEach(() => ngMocks.reset());
  afterEach(() => ngMocks.reset());

  it('uses the active component on the first and subsequent requests', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).mock(TargetComponent).build(),
    );
    TestBed.createComponent(HostComponent);

    const active = getMockedNgDefOf(TargetComponent, 'c');
    expect(MockComponent(TargetComponent)).toBe(active);
    expect(MockComponent(TargetComponent)).toBe(active);
  });

  it('uses the active directive on the first and subsequent requests', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).mock(TargetDirective).build(),
    );
    TestBed.createComponent(HostComponent);

    const active = getMockedNgDefOf(TargetDirective, 'd');
    expect(MockDirective(TargetDirective)).toBe(active);
    expect(MockDirective(TargetDirective)).toBe(active);
  });

  it('uses the active module on the first and subsequent requests', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).mock(TargetModule).build(),
    );
    TestBed.createComponent(HostComponent);

    const active = getMockedNgDefOf(TargetModule, 'm');
    expect(MockModule(TargetModule)).toBe(active);
    expect(MockModule(TargetModule)).toBe(active);
  });

  it('resolves a private child within a new builder while a previous fixture is active', () => {
    @Component({
      selector: 'parent-cold-15340',
      ['standalone' as never]: false,
      template: '<target-cold-15340></target-cold-15340>',
    })
    class ParentComponent {}

    @NgModule({
      declarations: [ParentComponent, TargetComponent],
      exports: [ParentComponent],
    })
    class PrivateModule {}

    TestBed.configureTestingModule(
      MockBuilder().keep(HostComponent).mock(TargetComponent).build(),
    );
    TestBed.createComponent(HostComponent);
    const next = MockBuilder()
      .mock(PrivateModule)
      .keep(ParentComponent)
      .mock(TargetComponent, { dependency: true, export: false })
      .build();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(next);
    const fixture = TestBed.createComponent(ParentComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, 'target-cold-15340');
    expect(child.providerTokens).toContain(
      getMockedNgDefOf(TargetComponent, 'c'),
    );
  });

  it('restores a previously cached module when the active fixture is destroyed', () => {
    const cached = MockModule(ProbeModule);
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(ProbeModule)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    const fixture = TestBed.createComponent(HostComponent);
    const active = MockModule(ProbeModule);
    expect(active).not.toBe(cached);
    expect(MockModule(ProbeModule)).toBe(active);

    fixture.destroy();
    expect(MockModule(ProbeModule)).toBe(cached);
  });

  it('does not leak a fixture module after a failing destroy callback', () => {
    const cached = MockModule(ProbeModule);
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(ProbeModule)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    const fixture = TestBed.createComponent(HostComponent);
    let attempts = 0;
    fixture.componentRef.onDestroy(() => {
      // View Engine can retry an interrupted destruction during TestBed reset.
      if (++attempts === 1) {
        throw new Error('fixture teardown');
      }
    });
    expect(MockModule(ProbeModule)).not.toBe(cached);
    expect(() => fixture.destroy()).toThrow();
    expect(attempts).toBe(1);
    TestBed.resetTestingModule();
    expect(MockModule(ProbeModule)).toBe(cached);
  });

  it('does not restore an invalidated module on fixture destruction', () => {
    const cached = MockModule(ProbeModule);
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(ProbeModule)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    const fixture = TestBed.createComponent(HostComponent);
    expect(MockModule(ProbeModule)).not.toBe(cached);

    ngMocks.globalWipe(TargetPipe);
    const next = MockModule(ProbeModule);
    fixture.destroy();
    expect(next).not.toBe(cached);
    expect(MockModule(ProbeModule)).toBe(next);
  });

  it('restores only the latest cache when the same fixture mock was selected again after a wipe', () => {
    const first = MockModule(ProbeModule);
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(ProbeModule)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    const fixture = TestBed.createComponent(HostComponent);
    const active = MockModule(ProbeModule);
    expect(active).not.toBe(first);

    ngMocks.globalWipe(TargetPipe);
    const latest = MockModule(ProbeModule);
    expect(latest).not.toBe(first);
    expect(latest).not.toBe(active);
    expect(MockModule(ProbeModule)).toBe(active);
    fixture.destroy();
    expect(MockModule(ProbeModule)).toBe(latest);
  });

  it('keeps a module transform local to the fixture that selected it', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(ProbeModule)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    TestBed.createComponent(HostComponent);
    const active = MockModule(ProbeModule);
    expect(active).toBe(getMockedNgDefOf(ProbeModule, 'm'));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const fixture = MockRender('{{ "input" | cold15340 }}');
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('keeps a captured transform only when the caller reuses the generated module', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    TestBed.createComponent(HostComponent);
    const retained = MockModule(ProbeModule);
    expect(MockModule(ProbeModule)).toBe(retained);

    TestBed.resetTestingModule();
    expect(MockModule(retained)).toBe(retained);
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const independent = MockRender('{{ "input" | cold15340 }}');
    expect(ngMocks.formatText(independent)).toBe('');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [retained] });
    const fixture = MockRender('{{ "input" | cold15340 }}');
    expect(ngMocks.formatText(fixture)).toBe('active');
  });

  it('uses the active transform the first time a module requests the pipe', () => {
    TestBed.configureTestingModule(
      MockBuilder()
        .keep(HostComponent)
        .mock(TargetPipe, () => 'active')
        .build(),
    );
    TestBed.createComponent(HostComponent);

    const probe = MockModule(ProbeModule);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [probe] });
    const fixture = MockRender('{{ "input" | cold15340 }}');
    expect(ngMocks.formatText(fixture)).toBe('active');
  });
});
