import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  DoCheck,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender } from 'ng-mocks';

let checks = 0;

@Directive({
  selector: '[checkProbe]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class CheckDirective implements DoCheck {
  public ngDoCheck(): void {
    checks += 1;
  }
}

@Component({
  selector: 'eager-target',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  changeDetection: ChangeDetectionStrategy.Default,
  template: '<div checkProbe></div>',
})
class EagerComponent {}

@Component({
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<eager-target></eager-target>',
})
class ParentComponent {}

describe('MockRender:change detection', () => {
  beforeEach(() => {
    checks = 0;
    TestBed.configureTestingModule({
      declarations: [CheckDirective, EagerComponent, ParentComponent],
    });
  });

  it('runs one check in a native eager view', () => {
    TestBed.createComponent(ParentComponent).detectChanges(false);
    expect(checks).toBe(1);
  });

  it('runs one check on a rendered element', () => {
    const fixture = MockRender('<div checkProbe></div>', {}, false);
    fixture.detectChanges(false);
    expect(checks).toBe(1);
  });

  it('runs one check in a rendered eager view', () => {
    const fixture = MockRender(EagerComponent, undefined, false);
    fixture.detectChanges(false);
    expect(checks).toBe(1);
  });
});
