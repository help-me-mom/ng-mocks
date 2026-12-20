import {
  Component,
  Directive,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Component({
  selector: 'local-page',
  ['standalone' as never]: false,
  template: '',
  providers: [{ provide: LABEL, useValue: 'local' }],
})
class PageComponent {}

@NgModule({ declarations: [PageComponent], exports: [PageComponent] })
class PageModule {}

@Directive({
  selector: '[localButton]',
  ['standalone' as never]: false,
})
class ButtonDirective {}

@NgModule({
  declarations: [ButtonDirective],
  exports: [ButtonDirective],
})
class ButtonModule {}

@Directive({
  selector: '[addedButton]',
  ['standalone' as never]: false,
  providers: [{ provide: LABEL, useValue: 'added' }],
})
class AddedButtonDirective {}

@Component({
  selector: 'button-page',
  ['standalone' as never]: false,
  template: '<button addedButton></button>',
})
class ButtonPageComponent {}

@NgModule({
  declarations: [ButtonPageComponent],
  exports: [ButtonPageComponent],
})
class ButtonPageModule {}

/**
 * Copying TestBed metadata could leave an excluded provider on a kept component or directive.
 * The cases exercise explicit declarations and declarations inside a kept module, including
 * directives and providers added later by TestBed overrides.
 */
describe('ng-mocks-guts:local copy', () => {
  it('applies the local exclusion to an explicit component declaration', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(PageComponent, undefined, LABEL),
    );
    const { injector } =
      TestBed.createComponent(PageComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('keeps the exclusion when copying the declarations and imports', () => {
    const { declarations, imports } = ngMocks.guts(
      PageComponent,
      undefined,
      LABEL,
    );
    TestBed.configureTestingModule({
      declarations: [...declarations!],
      imports: [...imports!],
    });
    const { injector } =
      TestBed.createComponent(PageComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('applies the local exclusion to an explicit directive declaration', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(AddedButtonDirective, undefined, LABEL),
    );
    const fixture = MockRender('<button addedButton></button>');
    const { injector } = ngMocks.find(fixture, AddedButtonDirective);
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('applies the local exclusion to a directive added to the module', () => {
    const metadata = ngMocks.guts(ButtonPageModule, undefined, LABEL);
    TestBed.overrideModule(ButtonPageModule, {
      add: { declarations: [AddedButtonDirective] },
    });
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(ButtonPageComponent);
    const { injector } = ngMocks.find(fixture, AddedButtonDirective);
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('keeps the exclusion on copied imports after adding a declaration', () => {
    const { imports } = ngMocks.guts(
      ButtonPageModule,
      undefined,
      LABEL,
    );
    TestBed.overrideModule(ButtonPageModule, {
      add: { declarations: [AddedButtonDirective] },
    });
    TestBed.configureTestingModule({ imports: [...imports!] });
    const fixture = MockRender(ButtonPageComponent);
    const { injector } = ngMocks.find(fixture, AddedButtonDirective);
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('excludes a late directive provider on copied imports', () => {
    const { imports } = ngMocks.guts(ButtonModule, undefined, LABEL);
    TestBed.overrideDirective(ButtonDirective, {
      add: { providers: [{ provide: LABEL, useValue: 'added' }] },
    });
    TestBed.configureTestingModule({ imports: [...imports!] });
    const fixture = MockRender('<button localButton></button>');
    const { injector } = ngMocks.find(fixture, ButtonDirective);
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('applies the local exclusion inside a kept module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(PageModule, undefined, LABEL),
    );
    const { injector } =
      TestBed.createComponent(PageComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });

  it('keeps the local exclusion when copying a module import', () => {
    const { imports } = ngMocks.guts(PageModule, undefined, LABEL);
    TestBed.configureTestingModule({ imports: [...imports!] });
    const { injector } =
      TestBed.createComponent(PageComponent).debugElement;
    expect(injector.get(LABEL, 'missing')).toBe('missing');
  });
});
