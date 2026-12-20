import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getMockedNgDefOf, MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'value-standalone-page',
  standalone: true,
  template: '',
})
class PageComponent {}

const OPTIONS = new InjectionToken<{ page: typeof PageComponent }>(
  'page',
);
const source = { page: PageComponent };

@NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
class StandalonePageSettingsModule {}

@Component({
  selector: 'value-standalone-host',
  standalone: true,
  imports: [StandalonePageSettingsModule, PageComponent],
  template: '<value-standalone-page></value-standalone-page>',
})
class HostComponent {}

describe('ng-mocks-guts:standalone values', () => {
  afterEach(() => ngMocks.globalWipe(OPTIONS));

  it('uses the child from a later import of a directly mocked standalone host', () => {
    ngMocks.globalKeep(OPTIONS);
    TestBed.configureTestingModule({
      imports: [MockComponent(HostComponent)],
    });
    const selected = getMockedNgDefOf(PageComponent, 'c');
    expect(selected).not.toBe(PageComponent);
    expect(ngMocks.get(OPTIONS).page).toBe(selected);
    expect(source.page).toBe(PageComponent);
  });
});
