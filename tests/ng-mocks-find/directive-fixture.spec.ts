import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: 'button[target]' })
class TargetDirective {}

describe('ng-mocks-find:directive fixture', () => {
  it('uses the directive fixture until it is destroyed', () => {
    TestBed.configureTestingModule({ imports: [TargetDirective] });
    const component = MockRender('<input>');
    const input = ngMocks.find(component, 'input');
    const directive = TestBed.createDirective(TargetDirective);
    directive.detectChanges();

    expect(ngMocks.findInstance(TargetDirective)).toBe(
      directive.directiveInstance,
    );
    directive.destroy();

    expect(ngMocks.find('input')).toBe(input);
    expect(ngMocks.findInstances(TargetDirective)).toEqual([]);
  });
});
