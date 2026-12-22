import { CommonModule } from '@angular/common';
import { Component, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'title',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  pure: false,
})
class TitlePipe implements PipeTransform {
  public value = '';

  public transform(value: string): string {
    this.value = value;
    return value;
  }
}

@Component({
  selector: 'conditional-title-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: "{{ 'body' | title }}",
})
class TitleHost {}

/**
 * An embedded view can share a parent with text and a later component.
 * Check binding order before and after the conditional view disappears.
 */
describe('ng-mocks-find-instances:embedded pipes', () => {
  it('keeps conditional text in order and the next host binding before its body', () => {
    TestBed.configureTestingModule({
      declarations: [TitlePipe, TitleHost],
      imports: [CommonModule],
    });
    const fixture = MockRender(
      `<div><ng-container *ngIf="shown">{{ 'first' | title }}</ng-container>{{ 'last' | title }}</div>
       <conditional-title-host [attr.title]="'host' | title"></conditional-title-host>`,
      { shown: true },
    );
    const parent = ngMocks.find(fixture, 'div');
    const host = ngMocks.find(fixture, TitleHost);
    const pipes = ngMocks.findInstances(fixture, TitlePipe);
    expect(pipes.length).toBe(4);
    expect(pipes[0].value).toBe('first');
    expect(pipes[1].value).toBe('last');
    expect(pipes[2].value).toBe('host');
    expect(pipes[3].value).toBe('body');
    expect(ngMocks.findInstance(parent, TitlePipe)).toBe(pipes[0]);
    expect(ngMocks.get(host, TitlePipe)).toBe(pipes[2]);

    fixture.componentInstance.shown = false;
    fixture.detectChanges();
    expect(ngMocks.findInstances(parent, TitlePipe)).toEqual([
      pipes[1],
    ]);
    expect(ngMocks.findInstance(parent, TitlePipe)).toBe(pipes[1]);
  });
});
