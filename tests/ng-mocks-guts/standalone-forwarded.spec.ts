import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Component({
  selector: 'forwarded-page',
  standalone: true,
  template: '',
  providers: [
    { provide: forwardRef(() => LABEL), useValue: 'local' },
  ],
})
class ForwardedPage {}

@NgModule({})
class ExtraModule {}

/**
 * Filtering local providers could miss a forwarded token or resolve another token too soon.
 * The cases apply local and global exclusions alongside late providers and configured imports.
 * They check registration order at compilation and discard pending exclusions on reset.
 */
describe('ng-mocks-guts:forwarded local providers', () => {
  it('applies a local exclusion to a forwarded token', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(ForwardedPage, undefined, LABEL),
    );
    const { injector } =
      TestBed.createComponent(ForwardedPage).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('keeps later TestBed registrations in order when compiling the component', async () => {
    const request = ngMocks.guts(ForwardedPage, undefined, LABEL);
    TestBed.configureTestingModule({
      ...request,
      providers: [{ provide: LABEL, useValue: 'first' }],
    });
    await TestBed.configureTestingModule({
      providers: [{ provide: LABEL, useValue: 'second' }],
    }).compileComponents();
    const { injector } =
      TestBed.createComponent(ForwardedPage).debugElement;
    expect(injector.get(LABEL)).toBe('second');
  });

  it('drops pending exclusions when TestBed resets before compilation', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(ForwardedPage, undefined, LABEL),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [ForwardedPage] });
    const { injector } =
      TestBed.createComponent(ForwardedPage).debugElement;
    expect(injector.get(LABEL)).toBe('local');
  });

  it('applies a global exclusion to a forwarded token', () => {
    ngMocks.globalExclude(LABEL);
    try {
      TestBed.configureTestingModule(ngMocks.guts(ForwardedPage));
      const { injector } =
        TestBed.createComponent(ForwardedPage).debugElement;
      expect(injector.get(LABEL, 'missing')).toBe('missing');
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('keeps the exclusion on a forwarded token after removing a sibling', () => {
    const { imports } = ngMocks.guts(
      [ForwardedPage, ExtraModule],
      undefined,
      LABEL,
    );
    const copy = [...imports!];
    copy.splice(copy.indexOf(ExtraModule), 1);
    TestBed.configureTestingModule({ imports: copy });
    const { injector } =
      TestBed.createComponent(ForwardedPage).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('keeps a late provider next to a configured module import', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [
        { provide: forwardRef(() => late), useValue: 'late' },
      ],
    })
    class LatePage {}

    @NgModule({
      imports: [{ ngModule: ExtraModule, providers: [] }, LatePage],
    })
    class PageModule {}

    TestBed.configureTestingModule(ngMocks.guts(PageModule));
    const late = new InjectionToken<string>('late');
    expect(
      TestBed.createComponent(LatePage).debugElement.injector.get(
        late,
      ),
    ).toBe('late');
  });

  it('respects a late provider added to a component with an existing exclusion', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: LABEL, useValue: 'local' }],
    })
    class SettingsComponent {}

    const request = ngMocks.guts(SettingsComponent, undefined, LABEL);
    TestBed.overrideComponent(SettingsComponent, {
      add: {
        providers: [
          { provide: forwardRef(() => late), useValue: 'late' },
        ],
      },
    });
    TestBed.configureTestingModule(request);
    const late = new InjectionToken<string>('late');
    const { injector } =
      TestBed.createComponent(SettingsComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
    expect(injector.get(late)).toBe('late');
  });

  it('excludes a local token without reading a neighboring forward reference early', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [
        { provide: LABEL, useValue: 'local' },
        { provide: forwardRef(() => late), useValue: 'late' },
      ],
    })
    class PageComponent {}

    TestBed.configureTestingModule(
      ngMocks.guts(PageComponent, undefined, LABEL),
    );
    const late = new InjectionToken<string>('late');
    const { injector } =
      TestBed.createComponent(PageComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
    expect(injector.get(late)).toBe('late');
  });
});
