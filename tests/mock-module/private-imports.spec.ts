import { Component, Directive, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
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
