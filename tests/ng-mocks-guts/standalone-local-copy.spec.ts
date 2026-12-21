import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');
const TITLE = new InjectionToken<string>('title');

@Component({
  selector: 'local-copy',
  standalone: true,
  template: '',
  providers: [{ provide: LABEL, useValue: 'local' }],
  viewProviders: [{ provide: TITLE, useValue: 'private' }],
})
class TargetComponent {}

@NgModule({})
class ExtraModule {}

/**
 * Local and view providers could lose a mock or exclusion when a standalone import was copied.
 * The tests compare original and copied imports, change providers with TestBed and isolate
 * later plain imports. Forwarded tokens and classes must remain lazy until component creation.
 */
describe('ng-mocks-guts:standalone local copy', () => {
  it('lets Angular defer a local token until the component is created', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [
        { provide: forwardRef(() => late), useValue: 'local' },
      ],
    })
    class LatePage {}

    TestBed.configureTestingModule({ imports: [LatePage] });
    const late = new InjectionToken<string>('late');
    expect(
      TestBed.createComponent(LatePage).debugElement.injector.get(
        late,
      ),
    ).toBe('local');
  });

  it('defers a local token when configuring the kept component', () => {
    @Component({
      standalone: true,
      template: '',
      providers: [
        { provide: forwardRef(() => late), useValue: 'local' },
      ],
    })
    class LatePage {}

    TestBed.configureTestingModule(ngMocks.guts(LatePage));
    const late = new InjectionToken<string>('late');
    expect(
      TestBed.createComponent(LatePage).debugElement.injector.get(
        late,
      ),
    ).toBe('local');
  });

  it('lets Angular defer a view provider token and its implementation until creation', () => {
    @Component({
      standalone: true,
      template: '',
      viewProviders: [
        {
          provide: forwardRef(() => LateService),
          useClass: forwardRef(() => LateService),
        },
      ],
    })
    class LatePage {}

    TestBed.configureTestingModule(ngMocks.guts(LatePage));
    class LateService {
      public value = 'private';
    }

    const { injector } =
      TestBed.createComponent(LatePage).debugElement;
    expect(injector.get(LateService).value).toBe('private');
  });

  it('resolves a bare class declared after the component', () => {
    @Component({
      standalone: true,
      template: '',
      viewProviders: [forwardRef(() => LateService)],
    })
    class LatePage {}

    // The JIT compiler formats a bare class when it reads the component definition.
    class LateService {
      public value = 'private';
    }

    TestBed.configureTestingModule(ngMocks.guts(LatePage));
    const { injector } =
      TestBed.createComponent(LatePage).debugElement;
    expect(injector.get(LateService).value).toBe('private');
  });

  it('applies a global exclusion to the component with MockBuilder', async () => {
    ngMocks.globalExclude(LABEL);
    try {
      await MockBuilder().keep(TargetComponent);
      const { injector } =
        TestBed.createComponent(TargetComponent).debugElement;
      expect(injector.get(LABEL, 'missing')).toBe('missing');
      expect(injector.get(TITLE)).toBe('private');
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('applies a global exclusion to the component in the original metadata', () => {
    ngMocks.globalExclude(LABEL);
    try {
      TestBed.configureTestingModule(ngMocks.guts(TargetComponent));
      const { injector } =
        TestBed.createComponent(TargetComponent).debugElement;
      expect(injector.get(LABEL, 'missing')).toBe('missing');
      expect(injector.get(TITLE)).toBe('private');
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('applies a global exclusion to the component on copied imports', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const { imports } = ngMocks.guts(TargetComponent);
      TestBed.configureTestingModule({ imports: [...imports!] });
      const { injector } =
        TestBed.createComponent(TargetComponent).debugElement;
      expect(injector.get(LABEL, 'missing')).toBe('missing');
      expect(injector.get(TITLE)).toBe('private');
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('retains the local exclusion after removing a sibling', () => {
    const { imports } = ngMocks.guts(
      [TargetComponent, ExtraModule],
      undefined,
      LABEL,
    );
    const copy = [...imports!];
    copy.splice(copy.indexOf(ExtraModule), 1);
    TestBed.configureTestingModule({ imports: copy });
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
    expect(injector.get(TITLE)).toBe('private');
  });

  it('applies the local exclusion in the original metadata', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(TargetComponent, undefined, LABEL),
    );
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
    expect(injector.get(TITLE)).toBe('private');
  });

  it('keeps the exclusion on copied imports without affecting a plain import', () => {
    const { imports } = ngMocks.guts(
      TargetComponent,
      undefined,
      LABEL,
    );
    TestBed.configureTestingModule({ imports: [...imports!] });
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
    expect(injector.get(TITLE)).toBe('private');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    expect(
      TestBed.createComponent(
        TargetComponent,
      ).debugElement.injector.get(LABEL),
    ).toBe('local');
  });

  it('keeps an exclusion when a later override adds a view provider', () => {
    const extra = new InjectionToken<string>('extra');
    const { imports } = ngMocks.guts(
      TargetComponent,
      undefined,
      extra,
    );
    expect(imports).toEqual([TargetComponent]);
    TestBed.overrideComponent(TargetComponent, {
      add: { viewProviders: [{ provide: extra, useValue: 'added' }] },
    });
    TestBed.configureTestingModule({ imports: [...imports!] });
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(extra, 'missing')).toBe('missing');
    expect(injector.get(TITLE)).toBe('private');
  });

  it('keeps a token mock on copied imports', () => {
    const { imports } = ngMocks.guts(TargetComponent, LABEL);
    TestBed.configureTestingModule({ imports: [...imports!] });
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('');
    expect(injector.get(TITLE)).toBe('private');
  });

  it('applies the token mock in the original metadata', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(TargetComponent, LABEL),
    );
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('');
    expect(injector.get(TITLE)).toBe('private');
  });

  it('keeps a view provider exclusion on copied imports', () => {
    const { imports } = ngMocks.guts(
      TargetComponent,
      undefined,
      TITLE,
    );
    TestBed.configureTestingModule({ imports: [...imports!] });
    const { injector } =
      TestBed.createComponent(TargetComponent).debugElement;
    expect(injector.get(LABEL)).toBe('local');
    expect(injector.get(TITLE, 'missing')).toBe('missing');
  });
});
