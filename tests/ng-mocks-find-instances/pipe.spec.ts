import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'label',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LabelPipe implements PipeTransform {
  public nodeType = 'label';
  public reads = 0;

  public get nodeName(): string {
    this.reads += 1;
    return 'label';
  }

  public transform(value: string): string {
    return value;
  }
}

describe('ng-mocks-find-instances:pipe', () => {
  it('distinguishes a pipe with a nodeName getter from a DOM node', () => {
    TestBed.configureTestingModule({ declarations: [LabelPipe] });
    const fixture = MockRender('<span>{{ "text" | label }}</span>');
    const element = ngMocks.find(fixture, 'span');

    expect(ngMocks.formatText(element)).toBe('text');
    const pipe = ngMocks.get(element, LabelPipe);
    expect(ngMocks.findInstance(element, LabelPipe)).toBe(pipe);
    expect(ngMocks.findInstances(element, LabelPipe)).toEqual([pipe]);
    expect(pipe.reads).toBe(0);
  });
});
