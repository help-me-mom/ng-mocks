import { Directive, EventEmitter } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[listedFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['left: shared', 'right: shared'],
  outputs: ['leftChanged: sent', 'rightChanged: sent'],
})
class ListedDirective {
  public left = '';
  public right = '';
  public readonly leftChanged = new EventEmitter<string>();
  public readonly rightChanged = new EventEmitter<string>();
}

describe('mock-render-metadata:listed-aliases', () => {
  const template =
    '<div listedFields shared="bound" (sent)="record($event)"></div>';

  it('matches Angular when a repeated field shares an alias with another field', () => {
    @Directive({
      selector: '[repeatedFields]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      inputs: ['left: old', 'right: shared', 'left: shared'],
    })
    class RepeatedDirective {
      public left = '';
      public right = '';
    }

    // View Engine resolves the public names first. Ivy resolves the fields first.
    const markup = '<div repeatedFields shared="bound"></div>';
    TestBed.configureTestingModule({
      declarations: [RepeatedDirective],
    });
    const real = MockRender(markup);
    const original = ngMocks.findInstance(real, RepeatedDirective);
    expect([original.left, original.right].sort()).toEqual([
      '',
      'bound',
    ]);
    expect(
      ngMocks.input<string>(ngMocks.find(real, 'div'), 'shared'),
    ).toBe('bound');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(RepeatedDirective)],
    });
    const mock = MockRender(markup);
    const target = ngMocks.findInstance(mock, RepeatedDirective);
    expect(target.left === 'bound').toBe(original.left === 'bound');
    expect(target.right === 'bound').toBe(original.right === 'bound');
    expect(
      ngMocks.input<string>(ngMocks.find(mock, 'div'), 'shared'),
    ).toBe('bound');
  });

  it('reads the fields Angular binds when two listed fields share an alias', () => {
    TestBed.configureTestingModule({
      declarations: [ListedDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ListedDirective);
    expect(target.left).toBe('');
    expect(target.right).toBe('bound');
    target.leftChanged.emit('left');
    target.rightChanged.emit('right');
    expect(events).toEqual(['right']);
    expect(ngMocks.input<string>(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(target.rightChanged);
  });

  it('binds only the last listed field for each alias on a mock', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(ListedDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ListedDirective);
    expect(target.left).toBeUndefined();
    expect(target.right).toBe('bound');
    target.leftChanged.emit('left');
    target.rightChanged.emit('right');
    expect(events).toEqual(['right']);
    expect(ngMocks.input<string>(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(target.rightChanged);
  });
});
