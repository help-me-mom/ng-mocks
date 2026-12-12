import {
  Component,
  Directive,
  InjectionToken,
  Injector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockDirective, ngMocks } from 'ng-mocks';

@Component({
  selector: 'child-15736',
  standalone: true,
  template: 'real child',
})
class ChildComponent {}

@Component({
  standalone: false,
  template: '<child-15736></child-15736>',
})
class HostComponent {}

@Directive({ selector: '[unrelated15736]', standalone: false })
class UnrelatedDirective {}

const VALUE = new InjectionToken<string>('VALUE');

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736', () => {
  for (const mocked of [false, true]) {
    it(`rejects a declared ${mocked ? 'mock' : 'real'} standalone component before changing TestBed`, () => {
      const child = MockComponent(ChildComponent);
      const invalid = mocked ? child : ChildComponent;
      const companion = mocked
        ? HostComponent
        : MockDirective(UnrelatedDirective);

      // Angular sees the original declarations when all entries are real or all are mocks.
      let message = '';
      try {
        TestBed.configureTestingModule({ declarations: [invalid] });
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(invalid.name);
      expect(message).toContain('standalone');
      expect(message).toContain('"imports"');
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        declarations: [HostComponent],
        imports: [child],
        providers: [{ provide: VALUE, useValue: 'original' }],
      });
      expect(() =>
        TestBed.configureTestingModule({
          declarations: [companion, invalid],
          providers: [{ provide: VALUE, useValue: 'rejected' }],
        }),
      ).toThrow(new Error(message));

      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      const element = ngMocks.find(fixture, ChildComponent);
      expect(element.injector.get(child)).toBe(
        element.componentInstance,
      );
      expect(ngMocks.formatText(fixture)).toBe('');
      expect(TestBed.inject(VALUE)).toBe('original');
    });
  }

  it('rejects a standalone component before resolving its external template', async () => {
    // Save the resource queue before registering this JIT-only class so reset can clear it.
    await TestBed.compileComponents();
    class PendingComponent {}
    Component({
      standalone: true,
      templateUrl: 'pending-15736.html',
    })(PendingComponent);

    let message = '';
    try {
      TestBed.configureTestingModule({
        declarations: [
          PendingComponent,
          MockDirective(UnrelatedDirective),
        ],
      });
    } catch (error) {
      message = (error as Error).message;
    }
    TestBed.resetTestingModule();
    expect(message).toContain(PendingComponent.name);
    expect(message).toContain('standalone');
    expect(message).toContain('"imports"');
  });
  it('retains the native rejection of a non-standalone import with a mock', () => {
    let message = '';
    try {
      TestBed.configureTestingModule({ imports: [HostComponent] });
      TestBed.inject(Injector);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(HostComponent.name);
    TestBed.resetTestingModule();
    expect(() => {
      TestBed.configureTestingModule({
        imports: [HostComponent, MockComponent(ChildComponent)],
      });
      TestBed.inject(Injector);
    }).toThrow(new Error(message));
  });
});
