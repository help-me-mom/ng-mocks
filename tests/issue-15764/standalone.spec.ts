import {
  Component,
  Directive,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockComponent,
  MockModule,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'viewResolution', standalone: false })
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@Component({
  selector: 'view-child',
  standalone: false,
  template: '',
})
class LeafComponent {}

@Directive({ selector: '[viewChildDirective]', standalone: false })
class LeafDirective {}

@NgModule({
  declarations: [LeafComponent, LeafDirective, LeafPipe],
  exports: [LeafComponent, LeafDirective, LeafPipe],
})
class LeafModule {}

@Component({
  selector: 'view-resolution-host',
  standalone: true,
  imports: [LeafModule],
  providers: [LeafComponent],
  viewProviders: [LeafDirective, LeafPipe],
  template: "{{ 'value' | viewResolution }}",
})
class HostComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:standalone', () => {
  afterEach(() => {
    ngMocks.globalWipe(LeafModule);
    ngMocks.globalWipe(LeafComponent);
    ngMocks.globalWipe(LeafDirective);
    ngMocks.globalWipe(LeafPipe);
  });

  it('uses real providers when the imported module is kept', () => {
    ngMocks.globalKeep(LeafModule);
    const parent = MockComponent(HostComponent);
    TestBed.configureTestingModule({
      imports: [parent],
    }).overrideComponent(parent, {
      set: { template: "{{ 'value' | viewResolution }}" },
    });
    const fixture = TestBed.createComponent(parent);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('real:value');
    const injector = fixture.debugElement.injector;
    expect(isMockOf(injector.get(LeafComponent), LeafComponent)).toBe(
      false,
    );
    expect(isMockOf(injector.get(LeafDirective), LeafDirective)).toBe(
      false,
    );
    expect(injector.get(LeafPipe).transform('value')).toBe(
      'real:value',
    );
  });

  it('uses the restored import for the template and its providers', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafComponent);
    ngMocks.globalKeep(LeafDirective);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostComponent, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(ngMocks.formatText(active)).toBe('real:value');
    const activeInjector = active.debugElement.injector;
    expect(
      isMockOf(activeInjector.get(LeafComponent), LeafComponent),
    ).toBe(false);
    expect(
      isMockOf(activeInjector.get(LeafDirective), LeafDirective),
    ).toBe(false);
    expect(activeInjector.get(LeafPipe).transform('value')).toBe(
      'real:value',
    );

    ngMocks.globalWipe(LeafComponent);
    ngMocks.globalWipe(LeafDirective);
    ngMocks.globalWipe(LeafPipe);
    expect(MockModule(LeafModule)).not.toBe(retained);
    const parent = MockComponent(HostComponent);
    expect(MockModule(LeafModule)).toBe(retained);
    TestBed.resetTestingModule();

    // Render the same binding with the mock component's own imports and view providers.
    TestBed.configureTestingModule({
      imports: [parent],
    }).overrideComponent(parent, {
      set: { template: "{{ 'value' | viewResolution }}" },
    });
    const restored = TestBed.createComponent(parent);
    restored.detectChanges();
    expect(ngMocks.formatText(restored)).toBe('');
    const injector = restored.debugElement.injector;
    expect(isMockOf(injector.get(LeafComponent), LeafComponent)).toBe(
      true,
    );
    expect(isMockOf(injector.get(LeafDirective), LeafDirective)).toBe(
      true,
    );
    expect(injector.get(LeafPipe).transform('value')).toBeUndefined();
  });
});
