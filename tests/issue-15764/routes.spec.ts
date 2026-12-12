import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterModule, ROUTES } from '@angular/router';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

let constructions = 0;

@Component({ standalone: true, template: '' })
class PageComponent {
  public constructor() {
    constructions++;
  }
}

@Component({ standalone: true, template: '' })
class ReplacementComponent {}

const routes = [{ path: 'page', component: PageComponent }];

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:routes', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('uses the mock even when the route is the only reference to the page', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild(routes))
      .mock(PageComponent);

    const page = ngMocks.get(ROUTES)[0][0].component!;
    const fixture = TestBed.createComponent(page);
    expect(isMockOf(fixture.componentInstance, PageComponent)).toBe(
      true,
    );
    expect(constructions).toBe(0);
    expect(routes[0].component).toBe(PageComponent);
  });

  it('retains the selected replacement in the route', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild(routes))
      .replace(PageComponent, ReplacementComponent);

    expect(ngMocks.get(ROUTES)[0][0].component).toBe(
      ReplacementComponent,
    );
    expect(routes[0].component).toBe(PageComponent);
  });
});
