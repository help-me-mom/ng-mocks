import {
  Component,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockComponent, ngMocks } from 'ng-mocks';

@Pipe({ name: 'tr', standalone: false })
class TrPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@NgModule({ declarations: [TrPipe], exports: [TrPipe] })
class TrModule {}

@Pipe({ name: 'tr', standalone: false })
class TestTrPipe implements PipeTransform {
  public transform(value: string): string {
    return `test:${value}`;
  }
}

@NgModule({ declarations: [TestTrPipe], exports: [TestTrPipe] })
class TrTestingModule {}

@Component({
  selector: 'app-child',
  standalone: true,
  imports: [TrModule],
  template: "{{ 'child' | tr }}",
})
class ChildComponent {}

@Component({
  selector: 'app-host',
  standalone: false,
  template: "{{ 'host' | tr }}<app-child></app-child>",
})
class HostComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15710
describe('issue-15710', () => {
  let warnings: string[];
  let originalWarn: typeof console.warn;

  beforeEach(() => {
    warnings = [];
    originalWarn = console.warn;
    ngMocks.stubMember(console, 'warn', (...args: unknown[]) => {
      warnings.push(args.join(' '));
    });
  });

  afterEach(() => {
    ngMocks.stubMember(console, 'warn', originalWarn);
    ngMocks.globalWipe(TrModule);
  });

  it('keeps the real imported child pipe private', () => {
    TestBed.configureTestingModule({
      imports: [TrTestingModule, ChildComponent],
      declarations: [HostComponent],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(warnings).toEqual([]);
    expect(ngMocks.formatText(fixture)).toBe('test:hostreal:child');
  });

  it('keeps the mocked child module out of the host pipe scope', () => {
    TestBed.configureTestingModule({
      imports: [TrTestingModule, MockComponent(ChildComponent)],
      declarations: [HostComponent],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(warnings).toEqual([]);
    expect(ngMocks.formatText(fixture)).toBe('test:host');
  });

  it('retains the private pipe inside the mock with the import order reversed', () => {
    const mock = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      imports: [mock, TrTestingModule],
      declarations: [HostComponent],
    }).overrideComponent(mock, {
      set: { template: "{{ 'child' | tr }}" },
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(warnings).toEqual([]);
    expect(ngMocks.formatText(fixture)).toBe('test:host');
    expect(
      isMockOf(ngMocks.findInstance(fixture, TrPipe), TrPipe),
    ).toBe(true);
  });
  it('keeps a globally mocked child module out of the host pipe scope', () => {
    ngMocks.globalMock(TrModule);
    TestBed.configureTestingModule({
      imports: [TrTestingModule, MockComponent(ChildComponent)],
      declarations: [HostComponent],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(warnings).toEqual([]);
    expect(ngMocks.formatText(fixture)).toBe('test:host');
  });
});
