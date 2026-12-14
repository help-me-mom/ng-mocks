import { CommonModule } from '@angular/common';
import {
  Component,
  ContentChild,
  ContentChildren,
  EventEmitter,
  Output,
  QueryList,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

let reads = 0;

@Component({
  selector: 'target-property-names',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @Output('ready') public readonly valueOf =
    new EventEmitter<string>();

  public get toLocaleString(): string {
    reads += 1;
    return 'original';
  }
}

describe('MockComponent:property-names', () => {
  beforeEach(() => {
    reads = 0;
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    });
  });

  it('stubs a getter that shadows an Object method', () => {
    const fixture = MockRender(
      '<target-property-names></target-property-names>',
    );
    const target = ngMocks.findInstance(fixture, TargetComponent);

    expect(target.toLocaleString).toBeUndefined();
    expect(reads).toBe(0);
  });

  it('emits through an aliased output that shadows an Object method', () => {
    const events: string[] = [];
    const fixture = MockRender(
      '<target-property-names (ready)="record($event)"></target-property-names>',
      { record: (value: string) => events.push(value) },
    );
    const target = ngMocks.findInstance(fixture, TargetComponent);
    const output = ngMocks.output<string>(fixture.point, 'ready');
    expect(output).toBe(target.valueOf);

    output.emit('sent');
    expect(events).toEqual(['sent']);
  });
});

@Component({
  selector: 'query-property-names',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class QueryComponent {
  @ContentChild('item', {} as never)
  public readonly propertyIsEnumerable?: TemplateRef<object>;

  @ContentChildren('item', { descendants: true })
  public readonly isPrototypeOf?: QueryList<TemplateRef<object>>;
}

describe('MockComponent:query property names', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(QueryComponent)],
    });
  });

  it('resolves a single content query that shadows an Object method', () => {
    const fixture = MockRender(
      '<query-property-names><ng-template #item>Item</ng-template></query-property-names>',
    );
    const target = ngMocks.findInstance(fixture, QueryComponent);

    expect(target.propertyIsEnumerable).toEqual(
      ngMocks.findTemplateRef(fixture, 'item'),
    );
  });

  it('resolves a content list that shadows an Object method', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const fixture = MockRender(`
      <query-property-names>
        <ng-container *ngFor="let label of ['First', 'Second']">
          <ng-template #item>{{ label }}</ng-template>
        </ng-container>
      </query-property-names>
    `);
    const target = ngMocks.findInstance(fixture, QueryComponent);

    expect(target.isPrototypeOf!.length).toBe(2);
  });
});
