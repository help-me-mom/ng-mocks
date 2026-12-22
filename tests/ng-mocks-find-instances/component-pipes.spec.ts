import { Component, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'label',
  pure: false,
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LabelPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@Component({
  selector: 'row-widget',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: "<span>{{ 'row' | label }}</span>",
})
class RowWidget {}

/**
 * Looking up pipes in one component view used to scan its siblings through
 * the parent view. Each matching span should contribute only its own pipe.
 */
describe('ng-mocks-find-instances:component pipes', () => {
  it('finds a pipe declared outside the component through its projected text', () => {
    TestBed.configureTestingModule({
      declarations: [LabelPipe, RowWidget],
    }).overrideComponent(RowWidget, {
      set: { template: '<span><ng-content></ng-content></span>' },
    });
    const fixture = MockRender(
      `<row-widget>{{ 'projected' | label }}</row-widget><i>{{ 'outside' | label }}</i>`,
    );
    const span = ngMocks.find(fixture, 'row-widget span');
    expect(ngMocks.formatText(span)).toBe('projected');
    const pipes = ngMocks.findInstances(span, LabelPipe);
    expect(pipes.length).toBe(1);
    expect(pipes[0]).toBe(ngMocks.get(span.childNodes[0], LabelPipe));
  });

  it('keeps the first row local when the query includes more component views', () => {
    TestBed.configureTestingModule({
      declarations: [LabelPipe, RowWidget],
    });
    const fixture = MockRender(`
      <row-widget class="pair"></row-widget><row-widget class="pair"></row-widget>
      <row-widget></row-widget><row-widget></row-widget><row-widget></row-widget>
      <row-widget></row-widget><row-widget></row-widget><row-widget></row-widget>
    `);
    const spans = ngMocks.findAll(fixture, 'row-widget span');
    const firstText = spans[0].childNodes[0].nativeNode;
    const name = firstText.nodeName;
    expect(name).toBe('#text');
    let reads = 0;
    Object.defineProperty(firstText, 'nodeName', {
      configurable: true,
      get: () => {
        reads += 1;
        return name;
      },
    });

    const pair = ngMocks.findInstances(
      'row-widget.pair span',
      LabelPipe,
    );
    const pairReads = reads;
    expect(pair.length).toBe(2);
    expect(pairReads).toBeGreaterThan(0);

    reads = 0;
    const pipes = ngMocks.findInstances('row-widget span', LabelPipe);
    expect(reads).toBeLessThanOrEqual(pairReads);
    expect(pipes.length).toBe(8);
    expect(pipes[0]).toBe(pair[0]);
    expect(pipes[1]).toBe(pair[1]);
    for (let index = 0; index < spans.length; index += 1) {
      expect(pipes[index]).toBe(ngMocks.get(spans[index], LabelPipe));
    }
  });
});
