import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'target-input-mirrors',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ count }}',
})
class TargetComponent implements OnChanges {
  @Input('item-count') public count: number | null = 0;
  public readonly changes: Array<number | null> = [];

  public ngOnChanges(): void {
    this.changes.push(this.count);
  }
}

describe('mock-render-metadata:input-mirrors', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
  });

  it('updates the OnPush input without consulting the instance constructor', () => {
    const fixture = MockRender(TargetComponent);
    let reads = 0;
    Object.defineProperty(
      fixture.point.componentInstance,
      'constructor',
      {
        get: () => {
          reads += 1;
          return Object;
        },
      },
    );

    fixture.componentInstance.count = 6;
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('6');
    expect(reads).toBe(0);
  });

  it('replaces an explicit getter locally when the original setter remains', () => {
    const params = { label: 'original' };
    const fixture = MockRender('{{ label }}', params);
    ngMocks.stubMember(
      fixture.componentInstance,
      'label',
      () => 'getter',
      'get',
    );
    ngMocks.stub(fixture.componentInstance, { label: 'local' });
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('local');
    expect(params.label).toBe('original');
  });

  it('restores a deleted binding on writable parameters', () => {
    const render = MockRenderFactory('{{ label }}', ['label']);
    const params: { label?: string } = { label: 'original' };
    const fixture = render(params);
    delete params.label;
    ngMocks.stub(fixture.componentInstance, { label: 'bound' });
    fixture.detectChanges();

    expect(params).toEqual({ label: 'bound' });
    expect(ngMocks.formatText(fixture)).toBe('bound');
  });

  it('overrides a missing binding locally when parameters are frozen', () => {
    const render = MockRenderFactory('{{ label }}', ['label']);
    const params: { label?: string } = Object.freeze({});
    const fixture = render(params);
    ngMocks.stub(fixture.componentInstance, { label: 'local' });
    fixture.detectChanges();

    expect(params.label).toBeUndefined();
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('keeps an object stub local when the parameter has no setter', () => {
    const params = {
      get label() {
        return 'original';
      },
    };
    const fixture = MockRender('{{ label }}', params);
    ngMocks.stub(fixture.componentInstance, { label: 'local' });
    fixture.detectChanges();

    expect(params.label).toBe('original');
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('keeps object stubs on the public binding', () => {
    const fixture = MockRender(TargetComponent);
    ngMocks.stub(fixture.componentInstance, { count: 7 });
    fixture.detectChanges();

    expect(fixture.point.componentInstance.changes).toEqual([
      null,
      7,
    ]);
    expect(ngMocks.formatText(fixture)).toBe('7');
  });

  it('preserves the link to supplied parameters after an object stub', () => {
    const params = { 'item-count': 2 };
    const fixture = MockRender(TargetComponent, params);
    ngMocks.stub(fixture.componentInstance, { 'item-count': 3 });
    fixture.detectChanges();

    expect(params['item-count']).toBe(3);
    expect(ngMocks.formatText(fixture)).toBe('3');
    params['item-count'] = 4;
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('4');
  });

  it('keeps stubMember writes on the public binding', () => {
    const fixture = MockRender(TargetComponent);
    ngMocks.stubMember(fixture.componentInstance, 'count', 7);
    fixture.detectChanges();

    expect(fixture.point.componentInstance.changes).toEqual([
      null,
      7,
    ]);
    expect(ngMocks.formatText(fixture)).toBe('7');
  });

  it('updates an aliased input through the wrapper before checking an OnPush component', () => {
    const fixture = MockRender(TargetComponent);
    const target = fixture.point.componentInstance;
    expect(target.changes).toEqual([null]);

    // The field name on the wrapper must write to the generated binding.
    fixture.componentInstance.count = 7;
    expect(target.count).toBeNull();
    fixture.detectChanges();

    expect(target.count).toBe(7);
    expect(target.changes).toEqual([null, 7]);
    expect(ngMocks.formatText(fixture)).toBe('7');
  });

  it('keeps an explicit parameter separate when it is not the public input name', () => {
    const params = { count: 7 };
    const fixture = MockRender(TargetComponent, params);
    fixture.componentInstance.count = 8;
    fixture.detectChanges();

    expect(params.count).toBe(8);
    expect(fixture.point.componentInstance.count).toBe(0);
    expect(fixture.point.componentInstance.changes).toEqual([]);
    expect(ngMocks.formatText(fixture)).toBe('0');
  });

  it('uses the selected public binding when a factory renders without parameters', () => {
    const render = MockRenderFactory(TargetComponent, ['item-count']);
    const fixture = render<{ 'item-count': number; count: number }>();
    expect(fixture.point.componentInstance.changes.length).toBe(1);
    fixture.componentInstance.count = 7;
    fixture.detectChanges();

    expect(fixture.componentInstance['item-count']).toBe(7);
    expect(fixture.point.componentInstance.changes.length).toBe(2);
    expect(fixture.point.componentInstance.changes[1]).toBe(7);
    expect(ngMocks.formatText(fixture)).toBe('7');
  });

  it('mirrors the unbound field when a factory selects no inputs', () => {
    const render = MockRenderFactory(TargetComponent, []);
    const fixture = render<{ count: number }>();

    expect(fixture.componentInstance.count).toBe(0);
    fixture.componentInstance.count = 7;
    expect(fixture.point.componentInstance.count).toBe(7);
    expect(fixture.point.componentInstance.changes).toEqual([]);
  });

  it('keeps a supplied parameter when a factory also renders without params', () => {
    const render = MockRenderFactory(TargetComponent);
    const params = { count: 7 };
    const supplied = render(params);
    const implicit = render();

    supplied.componentInstance.count = 8;
    supplied.detectChanges();

    expect(params.count).toBe(8);
    expect(supplied.point.componentInstance.count).toBeNull();
    expect(supplied.point.componentInstance.changes).toEqual([null]);
    expect(implicit.componentInstance.count).toBeNull();
  });
});
