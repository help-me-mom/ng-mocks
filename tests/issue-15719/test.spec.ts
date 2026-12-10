import { Component, inject, Injectable } from '@angular/core';
import { provideRouter, RouterLink } from '@angular/router';

import {
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class ApplicationService {
  public label = 'real';
}

@Component({
  imports: [RouterLink],
  selector: 'issue-15719',
  standalone: true,
  template: '<a routerLink="/home">{{ service.label }}</a>',
})
class TargetComponent {
  public readonly service = inject(ApplicationService);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15719
describe('issue-15719', () => {
  afterEach(() => ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS));

  it('keeps router root providers globally while allowing an explicit application mock', async () => {
    ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
    await MockBuilder(TargetComponent)
      .keep(RouterLink)
      .provide(provideRouter([]))
      .mock(ApplicationService, { label: 'mock' });

    const fixture = MockRender(TargetComponent);
    const link = ngMocks.find(fixture, 'a');

    expect(link.nativeElement.href).toBe(
      new URL('/home', document.baseURI).href,
    );
    expect(ngMocks.formatText(link)).toBe('mock');
  });
});
