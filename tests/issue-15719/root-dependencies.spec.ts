import { Component, inject, Injectable } from '@angular/core';
import { provideRouter, RouterLink } from '@angular/router';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class ApplicationService {
  public readonly name = 'application';
}

@Component({
  imports: [RouterLink],
  selector: 'issue-15719-target',
  standalone: true,
  template: '<a routerLink="/home">Home</a>',
})
class TargetComponent {
  public readonly application = inject(ApplicationService);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('issue-15719:rootDependencies', () => {
  beforeEach(() => {
    ngMocks.globalMock(RouterLink);
    ngMocks.defaultConfig(RouterLink, { rootDependencies: 'keep' });
  });
  afterEach(() => {
    ngMocks.globalWipe(RouterLink);
    ngMocks.defaultConfig(RouterLink);
  });

  it('renders a kept RouterLink while mocking application root services', async () => {
    await MockBuilder(TargetComponent)
      .keep(RouterLink)
      .provide(provideRouter([]));

    const fixture = MockRender(TargetComponent);
    const anchor = ngMocks.find(fixture, 'a');
    const application = fixture.point.componentInstance.application;

    expect(
      isMockOf(ngMocks.get(anchor, RouterLink), RouterLink),
    ).toBe(false);
    // Angular can write an absolute or relative href for the same destination.
    expect(anchor.nativeElement.href).toBe(
      new URL('/home', document.baseURI).href,
    );
    expect(isMockOf(application, ApplicationService)).toBe(true);
    expect(application.name).toBeUndefined();
  });

  it('leaves RouterLink mocked until the builder keeps it', async () => {
    await MockBuilder(TargetComponent).provide(provideRouter([]));

    const anchor = ngMocks.find(MockRender(TargetComponent), 'a');

    expect(
      isMockOf(ngMocks.get(anchor, RouterLink), RouterLink),
    ).toBe(true);
    expect(anchor.nativeElement.getAttribute('href')).toBeNull();
  });
});

describe('issue-15719:rootDependencies global setup', () => {
  beforeEach(() => {
    ngMocks.globalKeep(RouterLink);
    ngMocks.defaultConfig(RouterLink, { rootDependencies: 'keep' });
  });
  afterEach(() => ngMocks.globalWipe(RouterLink));

  it('renders the real link in a shallow test using only its global settings', async () => {
    await MockBuilder(TargetComponent).provide(provideRouter([]));
    const fixture = MockRender(TargetComponent);
    const anchor = ngMocks.find(fixture, 'a');

    expect(
      isMockOf(ngMocks.get(anchor, RouterLink), RouterLink),
    ).toBe(false);
    expect(anchor.nativeElement.href).toBe(
      new URL('/home', document.baseURI).href,
    );
    expect(
      isMockOf(
        fixture.point.componentInstance.application,
        ApplicationService,
      ),
    ).toBe(true);
  });
});
