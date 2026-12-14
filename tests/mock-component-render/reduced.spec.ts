import { CommonModule } from '@angular/common';
import {
  Component,
  ContentChildren,
  Directive,
  QueryList,
  TemplateRef,
} from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

@Component({
  selector: 'target-mock-component-render-reduced',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'target',
})
class TargetComponent {
  @ContentChildren(TargetDirective, {
    read: TemplateRef,
  } as never)
  public readonly templates?: QueryList<TemplateRef<TargetDirective>>;
}

describe('mock-component-render:reduced', () => {
  beforeEach(() =>
    MockBuilder()
      .keep(CommonModule)
      .mock(TargetComponent)
      .mock(TargetDirective),
  );

  it('drops unrendered entries when the query shrinks', () => {
    const params = { reduce: false };
    const fixture = MockRender(
      `
      <target-mock-component-render-reduced>
        <ng-template target>First</ng-template>
        <ng-container *ngIf="!reduce">
          <ng-template target>Second</ng-template>
        </ng-container>
      </target-mock-component-render-reduced>`,
      params,
    );
    const component = ngMocks.findInstance(TargetComponent);
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates', 0]);
      expect(ngMocks.formatText(fixture)).toBe('First');

      params.reduce = true;
      fixture.detectChanges();
      component.__render(['templates']);
    }
    expect(ngMocks.formatText(fixture)).toBe('First');
  });

  it('keeps the surviving view when the first template disappears', () => {
    const params = { reduce: false };
    const fixture = MockRender(
      `
      <target-mock-component-render-reduced>
        <ng-container *ngIf="!reduce">
          <ng-template target>First</ng-template>
        </ng-container>
        <ng-template target let-value><span>Second {{ value }}</span></ng-template>
      </target-mock-component-render-reduced>`,
      params,
    );
    const component = ngMocks.findInstance(TargetComponent);
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates'], 'before');
    }
    const span = ngMocks.find(fixture, 'span').nativeElement;
    expect(span.textContent).toBe('Second before');

    params.reduce = true;
    fixture.detectChanges();
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates'], 'after');
    }
    expect(ngMocks.formatText(fixture)).toBe('Second after');
    expect(ngMocks.find(fixture, 'span').nativeElement).toBe(span);
  });

  it('preserves unselected contexts when templates move', () => {
    const params = { labels: ['A', 'B'] };
    const fixture = MockRender(
      `
      <target-mock-component-render-reduced>
        <ng-container *ngFor="let label of labels">
          <ng-template target let-value>{{ label }}{{ value }}</ng-template>
        </ng-container>
      </target-mock-component-render-reduced>`,
      params,
    );
    const component = ngMocks.findInstance(TargetComponent);
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates'], 1);
      expect(ngMocks.formatText(fixture)).toBe('A1B1');

      params.labels.reverse();
      fixture.detectChanges();
      component.__render(['templates', 0], 2);
      expect(ngMocks.formatText(fixture)).toBe('B2A1');
      component.__hide(['templates', 1]);
    }
    expect(ngMocks.formatText(fixture)).toBe('B2');
  });

  it('hides the current first template after a reorder without rerendering', () => {
    const params = { labels: ['A', 'B'] };
    const fixture = MockRender(
      `
      <target-mock-component-render-reduced>
        <ng-container *ngFor="let label of labels">
          <ng-template target>{{ label }}</ng-template>
        </ng-container>
      </target-mock-component-render-reduced>`,
      params,
    );
    const component = ngMocks.findInstance(TargetComponent);
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates']);
      expect(ngMocks.formatText(fixture)).toBe('AB');
      params.labels.reverse();
      fixture.detectChanges();
      component.__hide(['templates', 0]);
    }
    expect(ngMocks.formatText(fixture)).toBe('A');
  });

  it('does not fail on fake hides', () => {
    const params = {
      reduce: false,
    };
    const fixture = MockRender(
      `
      <target-mock-component-render-reduced>
        <ng-template target>1</ng-template>
        <ng-template target>2</ng-template>
        <ng-container *ngIf="!reduce">
          <ng-template target>3</ng-template>
          <ng-template target>4</ng-template>
        </ng-container>
      </target-mock-component-render-reduced>`,
      params,
    );

    expect(fixture.nativeElement.innerHTML).not.toContain('1');
    expect(fixture.nativeElement.innerHTML).not.toContain('2');
    expect(fixture.nativeElement.innerHTML).not.toContain('3');
    expect(fixture.nativeElement.innerHTML).not.toContain('4');

    const component = ngMocks.findInstance(TargetComponent);
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates']);
    }
    expect(fixture.nativeElement.innerHTML).toContain('1');
    expect(fixture.nativeElement.innerHTML).toContain('2');
    expect(fixture.nativeElement.innerHTML).toContain('3');
    expect(fixture.nativeElement.innerHTML).toContain('4');

    params.reduce = true;
    fixture.detectChanges();
    // it also requires to trigger rerender in the mock component.
    if (isMockOf(component, TargetComponent, 'c')) {
      component.__render(['templates']);
    }
    expect(fixture.nativeElement.innerHTML).toContain('1');
    expect(fixture.nativeElement.innerHTML).toContain('2');
    expect(fixture.nativeElement.innerHTML).not.toContain('3');
    expect(fixture.nativeElement.innerHTML).not.toContain('4');
  });
});
