import {
  Component,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockModule, ngMocks } from 'ng-mocks';

@Pipe({ name: 'viewResolution', standalone: false })
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@NgModule({ declarations: [LeafPipe], exports: [LeafPipe] })
class LeafModule {}

@Component({
  selector: 'view-resolution-host',
  standalone: true,
  imports: [LeafModule],
  viewProviders: [LeafPipe],
  template: "{{ 'value' | viewResolution }}",
})
class HostComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:standalone', () => {
  afterEach(() => {
    ngMocks.globalWipe(LeafModule);
    ngMocks.globalWipe(LeafPipe);
  });

  it('uses the real view provider when the imported module is kept', () => {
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
    expect(
      fixture.debugElement.injector.get(LeafPipe).transform('value'),
    ).toBe('real:value');
  });

  it('uses the restored import for the template and its view provider', () => {
    const retained = MockModule(LeafModule);
    ngMocks.globalKeep(LeafPipe);
    TestBed.configureTestingModule({
      imports: [HostComponent, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(ngMocks.formatText(active)).toBe('real:value');
    expect(
      active.debugElement.injector.get(LeafPipe).transform('value'),
    ).toBe('real:value');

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
    expect(
      restored.debugElement.injector.get(LeafPipe).transform('value'),
    ).toBeUndefined();
  });
});
