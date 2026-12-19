import { Component, Directive, Input, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[exportItem]',
  exportAs: 'originalItem',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  @Input() public exportItem = '';
}

@Component({
  selector: 'export-panel',
  exportAs: 'originalPanel',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @Input() public label = '';
}

@NgModule({
  declarations: [TargetDirective],
  exports: [TargetDirective],
})
class TargetModule {}

describe('mock-render-metadata:generated-export-as', () => {
  afterEach(ngMocks.reset);

  it('resolves the new export on the real directive', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: { exportAs: 'activeItem' },
    });
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });

    const fixture = MockRender(
      '<span exportItem="item" #ref="activeItem">{{ ref.exportItem }}</span>',
    );
    expect(ngMocks.formatText(fixture)).toBe('item');
  });

  it('resolves the new export on the mock directive', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: { exportAs: 'activeItem' },
    });
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });

    const fixture = MockRender(
      '<span exportItem="item" #ref="activeItem">{{ ref.exportItem }}</span>',
    );
    expect(ngMocks.formatText(fixture)).toBe('item');
  });

  it('uses the new selector and export on the real component', () => {
    TestBed.overrideComponent(TargetComponent, {
      set: { selector: 'active-panel', exportAs: 'activePanel' },
    });
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });

    const fixture = MockRender(
      '<active-panel label="panel" #ref="activePanel"></active-panel>{{ ref.label }}',
    );
    expect(ngMocks.formatText(fixture)).toBe('panel');
  });

  it('uses the new selector and export on the mock component', () => {
    TestBed.overrideComponent(TargetComponent, {
      set: { selector: 'active-panel', exportAs: 'activePanel' },
    });
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    });

    const fixture = MockRender(
      '<active-panel label="panel" #ref="activePanel"></active-panel>{{ ref.label }}',
    );
    expect(ngMocks.formatText(fixture)).toBe('panel');
  });

  it('refreshes the declaring module until TestBed resets', () => {
    const original = MockModule(TargetModule);
    const unrelated = MockComponent(TargetComponent);
    TestBed.overrideDirective(TargetDirective, {
      add: { exportAs: 'activeItem' },
    });

    const active = MockModule(TargetModule);
    expect(active).not.toBe(original);
    expect(MockModule(TargetModule)).toBe(active);
    TestBed.configureTestingModule({ imports: [active] });
    const first = MockRender(
      '<span exportItem="before" #ref="activeItem">{{ ref.exportItem }}</span>',
    );
    expect(ngMocks.formatText(first)).toBe('before');
    TestBed.resetTestingModule();

    expect(MockComponent(TargetComponent)).toBe(unrelated);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    const second = MockRender(
      '<span exportItem="after" #ref="originalItem">{{ ref.exportItem }}</span>',
    );
    expect(ngMocks.formatText(second)).toBe('after');
  });
});
