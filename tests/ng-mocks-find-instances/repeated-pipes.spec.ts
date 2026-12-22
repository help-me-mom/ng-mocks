import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'label', pure: false, standalone: true })
class LabelPipe implements PipeTransform {
  public value = '';

  public transform(value: string): string {
    this.value = value;
    return value;
  }
}

/**
 * Ivy text nodes share a view lookup with their DOM parent.
 * Looking up a pipe used to scan all earlier rows again for each new row.
 */
describe('ng-mocks-find-instances:repeated pipes', () => {
  it('keeps pipes in order without revisiting the first text for each row', () => {
    TestBed.configureTestingModule({ imports: [LabelPipe] });
    const items = ['one', 'two'];
    const fixture = MockRender(
      '<div>@for (item of items; track item) { {{ item | label }} }</div>',
      { items },
    );
    const firstText = ngMocks.find(fixture, 'div').childNodes[0]
      .nativeNode;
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

    const initial = ngMocks.findInstances('div', LabelPipe);
    const initialReads = reads;
    expect(initial.length).toBe(2);
    expect(initial[0].value).toBe('one');
    expect(initial[1].value).toBe('two');
    expect(initialReads).toBeGreaterThan(0);

    items.push('three', 'four', 'five', 'six', 'seven', 'eight');
    fixture.detectChanges();
    reads = 0;
    const pipes = ngMocks.findInstances('div', LabelPipe);
    expect(reads).toBeLessThanOrEqual(initialReads);
    expect(pipes.length).toBe(items.length);
    for (let index = 0; index < items.length; index += 1) {
      expect(pipes[index].value).toBe(items[index]);
    }
    expect(pipes[0]).toBe(initial[0]);
  });

  it('orders an embedded text binding before the following parent binding', () => {
    TestBed.configureTestingModule({ imports: [LabelPipe] });
    const fixture = MockRender(
      `<div>@for (item of items; track item) { {{ item | label }} }{{ 'tail' | label }}</div>`,
      { items: ['one', 'two'] },
    );
    expect(ngMocks.formatText(fixture)).toBe('one two tail');
    const pipes = ngMocks.findInstances('div', LabelPipe);
    expect(pipes.length).toBe(3);
    expect(pipes[0].value).toBe('one');
    expect(pipes[1].value).toBe('two');
    expect(pipes[2].value).toBe('tail');
    expect(ngMocks.findInstance('div', LabelPipe)).toBe(pipes[0]);
    expect(ngMocks.get('div', LabelPipe)).toBe(pipes[0]);
  });

  it('visits repeated text once within a container and excludes sibling pipes', () => {
    TestBed.configureTestingModule({ imports: [LabelPipe] });
    const items = ['one', 'two'];
    const fixture = MockRender(
      `<div>
        <ng-container #group>@for (item of items; track item) { {{ item | label }} }</ng-container>
        <ng-container>{{ 'outside' | label }}</ng-container>
      </div>`,
      { items },
    );
    const group = ngMocks.reveal(fixture, '#group');
    const firstText = ngMocks.find(fixture, 'div').childNodes[0]
      .nativeNode;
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

    const initial = ngMocks.findInstances(group, LabelPipe);
    const initialReads = reads;
    expect(initial.length).toBe(2);
    expect(initial[0].value).toBe('one');
    expect(initial[1].value).toBe('two');
    expect(initialReads).toBeGreaterThan(0);

    items.push('three', 'four', 'five', 'six', 'seven', 'eight');
    fixture.detectChanges();
    reads = 0;
    const pipes = ngMocks.findInstances(group, LabelPipe);
    expect(reads).toBeLessThanOrEqual(initialReads);
    expect(pipes.length).toBe(items.length);
    for (let index = 0; index < items.length; index += 1) {
      expect(pipes[index].value).toBe(items[index]);
    }
    expect(pipes[0]).toBe(initial[0]);
  });
});
