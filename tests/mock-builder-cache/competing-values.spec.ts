import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

const ALIASES = new InjectionToken<object[]>('aliases');
const alias = {
  provide: ALIASES,
  useExisting: forwardRef(() => TargetDirective),
  multi: true,
};

@Directive({
  selector: '[target]',
  ['standalone' as never]: false,
  providers: [{ ...alias, useValue: {} }],
})
class TargetDirective {}

@Component({
  selector: 'page-item',
  template: '',
  ['standalone' as never]: false,
})
class PageComponent {}

@Injectable()
class Defaults {
  public readonly page = PageComponent;
}

const OPTIONS = new InjectionToken<Defaults>('options');
const base = { provide: OPTIONS, useClass: Defaults };

@NgModule({
  declarations: [PageComponent],
  providers: [{ ...base, useValue: { page: PageComponent } }],
})
class TargetModule {}

/**
 * View Engine and Ivy can select different strategies when useValue overrides another provider field.
 * Check that a multi provider keeps a directive's self alias only when Angular selects it.
 * Remap the component reference only when Angular uses the supplied value.
 */
describe('MockBuilder:competing values', () => {
  it('keeps only a selected self alias when a multi provider has a value override', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const real = MockRender('<div target></div>').point;
    const self =
      ngMocks.get(real, ALIASES)[0] ===
      ngMocks.get(real, TargetDirective);
    expect(self).toBe(!('ɵdir' in TargetDirective));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const node = MockRender('<div target></div>').point;
    if (self) {
      const aliases = ngMocks.get(node, ALIASES);
      expect(aliases.length).toBe(1);
      expect(aliases[0]).toBe(ngMocks.get(node, TargetDirective));
    } else {
      expect(ngMocks.get(node, ALIASES, undefined)).toBeUndefined();
    }
  });

  it('remaps the component in the value only when Angular selects the value', async () => {
    await MockBuilder().mock(TargetModule).keep(OPTIONS);
    const options = ngMocks.get(OPTIONS);

    if ('ɵmod' in TargetModule) {
      expect(options.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    } else {
      expect(options instanceof Defaults).toBe(true);
      expect(options.page).toBe(PageComponent);
    }
  });
});
