import {
  Component,
  forwardRef,
  Injector,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import { MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'forward-child-15736',
  standalone: true,
  template: 'real child',
})
class ChildComponent {}

@Component({
  selector: 'forward-companion-15736',
  standalone: false,
  template: '',
})
class CompanionComponent {}

@Component({
  selector: 'forward-parent-15736',
  standalone: true,
  imports: [ChildComponent],
  template: 'parent:<forward-child-15736></forward-child-15736>',
})
class ParentComponent {}

@Component({
  selector: 'forward-host-15736',
  standalone: false,
  template: 'host:<ng-template #outlet></ng-template>',
})
class HostComponent {
  @ViewChild('outlet', { read: ViewContainerRef, static: true })
  public outlet!: ViewContainerRef;
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736:forwardRef', () => {
  it('lets Angular validate a forward-referenced declaration when it creates the module injector', () => {
    const child = forwardRef(() => ChildComponent);

    // Angular's immediate check sees the reference. Its module validator
    // sees the standalone component once Angular resolves the declaration.
    const native: TestBed = TestBed.prototype;
    native.configureTestingModule.call(getTestBed(), {
      declarations: [child],
    });
    let nativeMessage = '';
    try {
      TestBed.inject(Injector);
    } catch (error) {
      nativeMessage = (error as Error).message;
    }
    expect(nativeMessage).toContain(ChildComponent.name);
    expect(nativeMessage).toContain('standalone');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [child, MockComponent(CompanionComponent)],
    });
    expect(() => TestBed.inject(Injector)).toThrow(
      new Error(nativeMessage),
    );
  });

  it('resolves a valid declaration after configuration and retains a supplied child mock', () => {
    let resolutions = 0;
    const declaration = forwardRef(() => {
      resolutions += 1;
      return host;
    });
    const child = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      declarations: [declaration],
      imports: [ParentComponent, child],
    });
    expect(resolutions).toBe(0);

    const host = HostComponent;
    const fixture = TestBed.createComponent(host);
    fixture.detectChanges();
    // The host creates the real parent. Its own standalone imports determine
    // which child renders, so this also exercises mixed TestBed substitution.
    fixture.componentInstance.outlet.createComponent(ParentComponent);
    fixture.detectChanges();

    expect(resolutions).toBeGreaterThan(0);
    const element = ngMocks.find(fixture, ChildComponent);
    expect(element.injector.get(child, null)).toBe(
      element.componentInstance,
    );
    expect(ngMocks.formatText(fixture)).toBe('host:parent:');
  });
});
