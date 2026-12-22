import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'projection-container',
  ['standalone' as never]: false,
  template:
    '<section><ng-container #group><ng-content></ng-content></ng-container></section>',
})
class ProjectionContainer {}

@Component({
  selector: 'projection-forward',
  ['standalone' as never]: false,
  template:
    '<projection-container><ng-content></ng-content></projection-container>',
})
class ProjectionForward {}

@Component({
  selector: 'projection-outlet',
  ['standalone' as never]: false,
  template:
    '<section><ng-template #body><ng-container #group><ng-content></ng-content></ng-container></ng-template>' +
    '<ng-container [ngTemplateOutlet]="body"></ng-container></section>',
})
class ProjectionOutlet {}

@Component({
  selector: 'projection-live-outlet',
  ['standalone' as never]: false,
  template:
    '<section><ng-template #body><ng-content></ng-content></ng-template>' +
    '<ng-container #group [ngTemplateOutlet]="body"></ng-container></section>',
})
class ProjectionLiveOutlet {}

@Component({
  selector: 'projection-direct-outlet',
  ['standalone' as never]: false,
  template:
    '<ng-template #body><ng-content></ng-content></ng-template>' +
    '<ng-container #group [ngTemplateOutlet]="body"></ng-container>',
})
class ProjectionDirectOutlet {}

@Component({
  selector: 'projection-slots',
  ['standalone' as never]: false,
  template:
    '<ng-container #selected><ng-content select="b"></ng-content></ng-container>' +
    '<ng-container #rest><ng-content></ng-content></ng-container>',
})
class ProjectionSlots {}

/**
 * The DOM parent of projected content can sit outside the logical Angular container.
 * A scoped lookup on the container must still include the nodes at its projection slot.
 */
describe('ng-mocks-crawl:projection container', () => {
  beforeEach(() =>
    MockBuilder(ProjectionContainer)
      .keep(ProjectionSlots)
      .keep(ProjectionForward)
      .keep(ProjectionOutlet)
      .keep(ProjectionLiveOutlet)
      .keep(ProjectionDirectOutlet)
      .keep(CommonModule),
  );

  it('reveals the projected element inside a container', () => {
    MockRender(
      '<projection-container><span #inside>yes</span></projection-container>',
    );
    const group = ngMocks.reveal('#group');

    expect(ngMocks.reveal(group, '#inside', null)).toBe(
      ngMocks.find('span'),
    );
    expect(ngMocks.formatText(group)).toBe('yes');
  });

  it('finds the component slot from an embedded template', () => {
    const fixture = MockRender(
      '<projection-outlet><span #inside>yes</span></projection-outlet>',
    );
    const group = ngMocks.reveal(fixture, '#group');

    // The outlet creates the container. The component owns the projection slot.
    expect(ngMocks.findTemplateRef(fixture, 'body')).toBeDefined();
    expect(ngMocks.reveal(group, '#inside', null)).toBe(
      ngMocks.find(fixture, 'span'),
    );
    expect(ngMocks.formatText(group)).toBe('yes');
  });

  it('includes the projected root of a template at its live outlet', () => {
    const fixture = MockRender(
      '<projection-live-outlet><span #inside>yes</span></projection-live-outlet>',
    );
    const group = ngMocks.reveal(fixture, '#group');
    const span = ngMocks.find(fixture, 'span');

    expect(ngMocks.reveal(group, '#inside', null)).toBe(span);
    expect(ngMocks.formatText(group)).toBe('yes');
    ngMocks.crawl(span, (_, parent) => {
      expect(parent).toBe(group);
      return true;
    });
  });

  it('keeps the outlet as parent when its host is also the DOM parent', () => {
    const fixture = MockRender(
      '<projection-direct-outlet><span #inside>yes</span></projection-direct-outlet>',
    );
    const group = ngMocks.reveal(fixture, '#group');
    const span = ngMocks.find(fixture, 'span');

    expect(ngMocks.reveal(group, '#inside', null)).toBe(span);
    expect(ngMocks.formatText(group)).toBe('yes');
    ngMocks.crawl(span, (_, parent) => {
      expect(parent).toBe(group);
      return true;
    });
  });

  it('follows content forwarded through a second component', () => {
    MockRender(
      '<projection-forward><span #inside>yes</span></projection-forward>',
    );
    const group = ngMocks.reveal('#group');
    const span = ngMocks.find('span');

    expect(ngMocks.reveal(group, '#inside', null)).toBe(span);
    expect(ngMocks.formatText(group)).toBe('yes');
    ngMocks.crawl(span, (_, parent) => {
      expect(parent).toBe(group);
      return true;
    });
  });

  it('keeps projected siblings in their own slots when the host is also their DOM parent', () => {
    MockRender(
      '<projection-slots><b #one>first</b>other<b #two>second</b></projection-slots>',
    );
    const selected = ngMocks.reveal('#selected');
    const rest = ngMocks.reveal('#rest');
    const matches = ngMocks.findAll('b');

    expect(ngMocks.reveal(selected, '#one')).toBe(matches[0]);
    expect(ngMocks.reveal(selected, '#two')).toBe(matches[1]);
    expect(ngMocks.revealAll(rest, '#one')).toEqual([]);
    expect(ngMocks.formatText(rest)).toBe('other');
    ngMocks.crawl(matches[1], (_, parent) => {
      expect(parent).toBe(selected);
      return true;
    });
  });
});
