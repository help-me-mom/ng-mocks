import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-find:class selectors', () => {
  it('finds the attached directive without reading its static injector', () => {
    let reads = 0;
    @Directive({
      selector: '[target]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class TargetDirective {
      public static get injector(): undefined {
        reads += 1;
        return undefined;
      }
    }

    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const fixture = MockRender('<div></div><span target></span>');
    const span = ngMocks.find(fixture, 'span');
    const before = reads;

    expect(ngMocks.find(TargetDirective, undefined)).toBe(span);
    expect(ngMocks.findAll(fixture, TargetDirective)).toEqual([span]);
    expect(reads).toBe(before);
  });

  it('does not return a missing directive class as a debug node', () => {
    @Directive({
      selector: '[missing]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class MissingDirective {
      public static readonly nativeElement = {};
    }

    TestBed.configureTestingModule({
      declarations: [MissingDirective],
    });
    const fixture = MockRender('<span></span>');

    expect(
      ngMocks.find(fixture, MissingDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.findAll(MissingDirective)).toEqual([]);
  });
});
