import { CommonModule } from '@angular/common';
import {
  Component,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockModule,
  MockPipe,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'label', standalone: false })
class LabelPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@Component({
  selector: 'private-label-widget',
  standalone: false,
  template: '{{ "input" | label }}',
})
class Widget {}

@NgModule({ declarations: [Widget, LabelPipe] })
class WidgetModule {}

@Component({
  selector: 'module-widget-dashboard',
  standalone: true,
  imports: [CommonModule],
  template:
    '<ng-container *ngComponentOutlet="widget; ngModule: owner"></ng-container>',
})
class Dashboard {
  public readonly widget = Widget;
  public readonly owner = WidgetModule;
}

/**
 * An outlet can load a module without importing it into the test module.
 * Its private pipe takes precedence over an earlier mock while the widget is active.
 */
describe('getMockedNgDefOf:outlet module', () => {
  afterEach(() => ngMocks.reset());

  it('resolves the module created by the outlet', () => {
    const earlier = MockModule(WidgetModule);
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('input');
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${WidgetModule.name}`),
    );

    fixture.destroy();
    expect(getMockedNgDefOf(earlier, 'm')).toBe(earlier);
  });

  it('resolves a private pipe in the widget template', () => {
    const earlier = MockPipe(LabelPipe, () => 'earlier');
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('input');
    expect(() => getMockedNgDefOf(earlier, 'p')).toThrow(
      new Error(`There is no mock for ${LabelPipe.name}`),
    );

    fixture.destroy();
    expect(getMockedNgDefOf(earlier, 'p')).toBe(earlier);
  });
});
