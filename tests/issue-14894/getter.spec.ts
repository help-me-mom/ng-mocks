import {
  Component,
  input,
  reflectComponentType,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

let transformations = 0;

@Component({
  selector: 'target-14894-getter',
  standalone: true,
  template: '{{ value() }}',
})
class TargetComponent {
  public readonly value = input('initial', {
    transform: (value: string) => {
      transformations += 1;
      return `transformed:${value}`;
    },
  });
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14894
describe('issue-14894:getter', () => {
  // The root TypeScript-only runner does not transform signal declarations.
  if (!reflectComponentType(TargetComponent)?.inputs.length) {
    it('needs compiled signal input metadata', () => {
      expect(true).toBeTruthy();
    });

    return;
  }

  it('transforms a replacement getter after an early read', () => {
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    transformations = 0;
    const fixture = MockRender(TargetComponent, undefined, false);
    const signal = fixture.point.componentInstance.value;
    expect(fixture.componentInstance.value).toBe('initial');

    // Replacing the getter changes the binding without calling its setter.
    ngMocks.stubMember(
      fixture.componentInstance,
      'value',
      () => 'replacement',
      'get',
    );
    expect(transformations).toBe(0);
    fixture.detectChanges();
    expect(fixture.point.componentInstance.value).toBe(signal);
    expect(signal()).toBe('transformed:replacement');
    expect(ngMocks.formatText(fixture)).toBe(
      'transformed:replacement',
    );
    fixture.detectChanges();
    expect(transformations).toBe(1);
  });
});
