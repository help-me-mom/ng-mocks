import { Component, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'child-15736',
  standalone: true,
  template: 'real child',
})
class ChildComponent {}

@Component({
  selector: 'host-15736',
  standalone: false,
  template: '<child-15736></child-15736>',
})
class HostComponent {}

@Component({
  selector: 'unrelated-15736',
  standalone: false,
  template: '',
})
class UnrelatedComponent {}

const VALUE = new InjectionToken<string>('VALUE');

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
// Rebuilding a mixed TestBed can move a misplaced declaration to imports
// before Angular gets to check the original configuration.
describe('issue-15736', () => {
  it('rejects a declared standalone mock during configuration with the native error', () => {
    const mock = MockComponent(ChildComponent);

    // With only mock entries, Angular receives the original declarations.
    let nativeMessage = '';
    try {
      TestBed.configureTestingModule({ declarations: [mock] });
    } catch (error) {
      nativeMessage = (error as Error).message;
    }
    expect(nativeMessage).toContain('standalone');
    expect(nativeMessage).toContain('"imports"');
    TestBed.resetTestingModule();

    expect(() =>
      TestBed.configureTestingModule({
        declarations: [HostComponent, mock],
      }),
    ).toThrow(new Error(nativeMessage));
  });

  it('rejects a real standalone declaration alongside a mock and preserves the earlier TestBed', () => {
    let nativeMessage = '';
    try {
      TestBed.configureTestingModule({
        declarations: [ChildComponent],
      });
    } catch (error) {
      nativeMessage = (error as Error).message;
    }
    expect(nativeMessage).toContain('standalone');
    expect(nativeMessage).toContain('"imports"');
    TestBed.resetTestingModule();

    const child = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [child],
      providers: [{ provide: VALUE, useValue: 'original' }],
    });
    const unrelated = MockComponent(UnrelatedComponent);
    expect(() =>
      TestBed.configureTestingModule({
        declarations: [ChildComponent, unrelated],
        providers: [{ provide: VALUE, useValue: 'rejected' }],
      }),
    ).toThrow(new Error(nativeMessage));

    // The failed addition must leave the previous mock and provider usable.
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const element = ngMocks.find(fixture, ChildComponent);
    expect(element.injector.get(child)).toBe(
      element.componentInstance,
    );
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(TestBed.inject(VALUE)).toBe('original');
  });
});
