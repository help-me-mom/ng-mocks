import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Component({
  selector: 'forwarded-classic',
  ['standalone' as never]: false,
  template: '',
  viewProviders: [
    { provide: forwardRef(() => LABEL), useValue: 'private' },
  ],
})
class PageComponent {}

@NgModule({ declarations: [PageComponent], exports: [PageComponent] })
class PageModule {}

/**
 * A view provider behind forwardRef could escape an exclusion on an imported component.
 * The tests exclude it through copied imports and preserve a second token added by a TestBed
 * override before that token is defined.
 */
describe('ng-mocks-guts:forwarded view providers', () => {
  it('applies the exclusion to a view provider of an imported component', () => {
    const { imports } = ngMocks.guts(PageModule, undefined, LABEL);
    TestBed.configureTestingModule({ imports: [...imports!] });
    const fixture = MockRender(PageComponent);
    expect(fixture.point.injector.get(LABEL, 'missing')).toBe(
      'missing',
    );
  });

  it('retains a late view provider added before configuring a kept module', () => {
    const request = ngMocks.guts(PageModule, undefined, LABEL);
    TestBed.overrideComponent(PageComponent, {
      add: {
        viewProviders: [
          { provide: forwardRef(() => late), useValue: 'late' },
        ],
      },
    });
    TestBed.configureTestingModule(request);
    const late = new InjectionToken<string>('title');
    const fixture = MockRender(PageComponent);
    expect(fixture.point.injector.get(LABEL, 'missing')).toBe(
      'missing',
    );
    expect(fixture.point.injector.get(late)).toBe('late');
  });
});
