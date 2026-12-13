import {
  Component,
  Directive,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockDirective,
  MockModule,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[privateImport]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PrivateDirective {}

@NgModule({
  declarations: [PrivateDirective],
  exports: [PrivateDirective],
})
class PrivateModule {}

const REPLACEMENT = new InjectionToken<string>('replacement');

@Directive({
  selector: '[privateImport]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ReplacementDirective {
  public static constructed = 0;

  public constructor() {
    ReplacementDirective.constructed += 1;
  }
}

@NgModule({
  declarations: [ReplacementDirective],
  exports: [ReplacementDirective],
  providers: [{ provide: REPLACEMENT, useValue: 'replacement' }],
})
class ReplacementModule {}

@Directive({
  selector: '[publicImport]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PublicDirective {}

@NgModule({
  declarations: [PublicDirective],
  exports: [PublicDirective],
})
class PublicModule {}

@NgModule({
  imports: [PrivateModule, PublicModule],
  exports: [PublicModule],
})
class OuterModule {}

@Component({
  selector: 'private-imports-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<span privateImport publicImport></span>',
})
class HostComponent {}

describe('MockModule:private imports', () => {
  beforeEach(() => {
    ReplacementDirective.constructed = 0;
  });

  afterEach(() => ngMocks.globalWipe(PrivateModule));

  it('does not export a private import when globally mocked', async () => {
    ngMocks.globalMock(PrivateModule);
    const outerModule = MockModule(OuterModule);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, null),
    ).toBeNull();
    expect(
      ngMocks.findInstance(fixture, PublicDirective),
    ).toBeDefined();
  });

  it('does not export a private import when globally kept', async () => {
    ngMocks.globalKeep(PrivateModule);
    const outerModule = MockModule(OuterModule);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, null),
    ).toBeNull();
    expect(
      ngMocks.findInstance(fixture, PublicDirective),
    ).toBeDefined();
  });

  it('keeps a globally replaced import private while registering its providers', async () => {
    ngMocks.globalReplace(PrivateModule, ReplacementModule);
    const outerModule = MockModule(OuterModule);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    // The injector sees the replacement. The host sees only re-exported directives.
    expect(ngMocks.get(REPLACEMENT)).toBe('replacement');
    expect(
      ngMocks.findInstance(fixture, ReplacementDirective, undefined),
    ).toBeUndefined();
    expect(
      ngMocks.findInstance(fixture, PublicDirective),
    ).toBeDefined();
  });

  it('exposes the replacement when TestBed imports it explicitly', async () => {
    ngMocks.globalReplace(PrivateModule, ReplacementModule);
    const outerModule = MockModule(OuterModule);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule, ReplacementModule],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(
      ngMocks.findInstance(fixture, ReplacementDirective),
    ).toBeDefined();
    expect(ReplacementDirective.constructed).toBe(1);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
  });

  it('exposes only the mock when TestBed imports a mock of the replacement', async () => {
    ngMocks.globalReplace(PrivateModule, ReplacementModule);
    const outerModule = MockModule(OuterModule);
    const replacement = MockModule(ReplacementModule);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule, replacement],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    // The mock also provides the original token. Count real instances separately.
    const directive = ngMocks.findInstance(
      fixture,
      ReplacementDirective,
    );
    expect(isMockOf(directive, ReplacementDirective)).toBe(true);
    expect(getMockedNgDefOf(ReplacementModule, 'm')).toBe(
      replacement,
    );
    expect(ReplacementDirective.constructed).toBe(0);
  });

  it('exposes only the re-exported module to a host declared in TestBed', async () => {
    const outerModule = MockModule(OuterModule);
    const publicDirective = MockDirective(PublicDirective);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    // Both attributes are present. Only the public one should match a directive.
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, null),
    ).toBeNull();
    expect(
      ngMocks.find(fixture, PublicDirective).providerTokens,
    ).toContain(publicDirective);
  });

  it('exposes the private module when TestBed imports its mock explicitly', async () => {
    const outerModule = MockModule(OuterModule);
    const privateModule = MockModule(PrivateModule);
    const privateDirective = MockDirective(PrivateDirective);
    await TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [outerModule, privateModule],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(getMockedNgDefOf(PrivateModule, 'm')).toBe(privateModule);
    expect(
      ngMocks.find(fixture, PrivateDirective).providerTokens,
    ).toContain(privateDirective);
  });
});
