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
  selector: '[editorTab]',
  ['standalone' as never]: false,
})
class EditorTab {}

@Component({
  selector: 'editor-tabs',
  ['standalone' as never]: false,
  template: '',
})
class EditorTabs {
  @ContentChildren(EditorTab, { read: TemplateRef } as never)
  public readonly templates?: QueryList<TemplateRef<EditorTab>>;
}

/**
 * Moving an attached view can blur its editor even when the view keeps its position.
 * Hiding a sibling or updating its context must keep the original input focused.
 */
describe('mock-component-render:focused view', () => {
  beforeEach(() =>
    MockBuilder().keep(CommonModule).mock(EditorTabs).mock(EditorTab),
  );

  it('keeps focus when an earlier template leaves the query', () => {
    const params = { showFirst: true };
    const fixture = MockRender(
      `
      <editor-tabs>
        <ng-container *ngIf="showFirst">
          <ng-template editorTab>First</ng-template>
        </ng-container>
        <ng-template editorTab let-value><input>{{ value }}</ng-template>
      </editor-tabs>
    `,
      params,
    );
    const component = ngMocks.findInstance(EditorTabs);
    if (isMockOf(component, EditorTabs, 'c')) {
      component.__render(['templates'], 'before');
    }
    const input = ngMocks.find(fixture, 'input').nativeElement;
    input.focus();
    expect(document.activeElement === input).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('Firstbefore');

    params.showFirst = false;
    fixture.detectChanges();
    expect(document.activeElement === input).toBe(true);
    if (isMockOf(component, EditorTabs, 'c')) {
      component.__render(['templates'], 'after');
    }
    expect(ngMocks.formatText(fixture)).toBe('after');
    expect(document.activeElement === input).toBe(true);
  });

  it('keeps focus when a later tab is hidden', () => {
    const fixture = MockRender(`
      <editor-tabs>
        <ng-template editorTab><input></ng-template>
        <ng-template editorTab>Second</ng-template>
      </editor-tabs>
    `);
    const component = ngMocks.findInstance(EditorTabs);
    if (isMockOf(component, EditorTabs, 'c')) {
      component.__render(['templates']);
    }
    const input = ngMocks.find(fixture, 'input').nativeElement;
    input.focus();
    expect(document.activeElement === input).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('Second');

    if (isMockOf(component, EditorTabs, 'c')) {
      component.__hide(['templates', 1]);
    }
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(document.activeElement === input).toBe(true);
  });

  it('keeps focus when a sibling context changes', () => {
    const fixture = MockRender(`
      <editor-tabs>
        <ng-template editorTab><input></ng-template>
        <ng-template editorTab let-value>{{ value }}</ng-template>
      </editor-tabs>
    `);
    const component = ngMocks.findInstance(EditorTabs);
    if (isMockOf(component, EditorTabs, 'c')) {
      component.__render(['templates'], 'before');
    }
    const input = ngMocks.find(fixture, 'input').nativeElement;
    input.focus();
    expect(document.activeElement === input).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('before');

    if (isMockOf(component, EditorTabs, 'c')) {
      component.__render(['templates', 1], 'after');
    }
    expect(ngMocks.formatText(fixture)).toBe('after');
    expect(document.activeElement === input).toBe(true);
  });
});
