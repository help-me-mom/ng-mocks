import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockDirective,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Directive({ standalone: true })
class BaseValue {
  @Input({ alias: 'baseValue', transform: Number }) public value = 0;
}

@Component({
  selector: 'child-value',
  standalone: true,
  inputs: [{ name: 'value', alias: 'childValue', transform: Number }],
  template: '',
})
class ChildValueComponent extends BaseValue {}

const childWrites: string[] = [];

@Directive({ standalone: true })
class ValueHost {
  @Input() public value = '';
}

@Component({
  selector: 'scaled-child-value',
  standalone: true,
  hostDirectives: [
    { directive: ValueHost, inputs: ['value: childValue'] },
  ],
  inputs: [
    {
      name: 'value',
      alias: 'childValue',
      transform: (value: string) => {
        childWrites.push(value);
        return Number(value) * 2;
      },
    },
  ],
  template: '',
})
class ScaledChildComponent extends BaseValue {}

const componentInputs = [{ name: 'value', transform: String }];
const directiveInputs = [
  { name: 'value', alias: 'publicValue', transform: Number },
];

@Component({
  selector: 'target-metadata-transform[value]',
  standalone: true,
  inputs: componentInputs,
  template: '{{ value }}',
})
class TargetComponent {
  @Input({ transform: Number }) public value: number | string = 0;
}

@Component({
  selector: 'target-metadata-no-transform[value]',
  standalone: true,
  inputs: componentInputs,
  template: '{{ value }}',
})
class UntransformedComponent {
  @Input() public value: number | string = 0;
}

@Directive({
  selector: '[metadataTransformedValue]',
  standalone: true,
  inputs: directiveInputs,
})
class TargetDirective {
  public value: number | string = 0;
}

// Input transforms are available from Angular 16.1. Property decorators take
// precedence over the same input declared in the component metadata array.
describe('mock-render-metadata:input-transforms', () => {
  it('preserves the input order when both aliases of a mock are supplied', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(ChildValueComponent)],
    });
    const fixture = MockRender(ChildValueComponent, {
      childValue: '7',
      baseValue: '8',
    });
    expect(fixture.point.componentInstance.value).toBe(8);
  });

  it('initializes a mocked field from either inherited alias without a second write', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(ChildValueComponent)],
    });
    const render = MockRenderFactory(ChildValueComponent);
    const first = render(undefined, false);
    first.componentRef.setInput('baseValue', '7');
    first.detectChanges();
    expect(first.point.componentInstance.value).toBe(7);

    const second = render(undefined, false);
    second.componentRef.setInput('childValue', '8');
    second.detectChanges();
    expect(second.point.componentInstance.value).toBe(8);
  });

  it('keeps inherited aliases together when TestBed adds an unrelated mock input', () => {
    const mock = MockComponent(ChildValueComponent);
    TestBed.configureTestingModule({
      imports: [mock],
    }).overrideComponent(mock, {
      add: { inputs: ['extra'] },
    });
    const fixture = MockRender(ChildValueComponent, undefined, false);
    fixture.componentRef.setInput('baseValue', '7');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.value).toBe(7);
    fixture.componentRef.setInput('childValue', '8');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.value).toBe(8);
  });

  it('initializes the other recipient when only the inherited alias is supplied', () => {
    // Angular can associate the transform with the field or with its public alias.
    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    });
    const native = MockRender(
      `<scaled-child-value [baseValue]="base"></scaled-child-value>
       <scaled-child-value [childValue]="child"></scaled-child-value>`,
      { base: '7', child: '5' },
    );
    const [base, child] = ngMocks.findInstances(
      native,
      ScaledChildComponent,
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    });
    const fixture = MockRender(
      ScaledChildComponent,
      undefined,
      false,
    );
    fixture.componentRef.setInput('baseValue', '7');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.value).toBe(base.value);
    expect(ngMocks.findInstance(fixture, ValueHost).value).toBeNull();

    fixture.componentRef.setInput('childValue', '5');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.value).toBe(child.value);
    expect(ngMocks.findInstance(fixture, ValueHost).value).toBe('5');
  });

  it('initializes an independent host even when it shares the later alias', () => {
    const hostDirectives = [
      { directive: ValueHost, inputs: ['value: baseValue'] },
    ];
    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    }).overrideComponent(ScaledChildComponent, {
      set: { hostDirectives },
    });
    const native = MockRender(
      '<scaled-child-value [childValue]="amount"></scaled-child-value>',
      { amount: '7' },
    );
    const expected = ngMocks.findInstance(
      native,
      ScaledChildComponent,
    ).value;
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    }).overrideComponent(ScaledChildComponent, {
      set: { hostDirectives },
    });
    const fixture = MockRender(
      ScaledChildComponent,
      undefined,
      false,
    );
    fixture.componentRef.setInput('childValue', '7');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.value).toBe(expected);
    expect(ngMocks.findInstance(fixture, ValueHost).value).toBeNull();
  });

  it('keeps the binding order when both aliases change together', () => {
    childWrites.length = 0;
    const hostDirectives = [
      { directive: ValueHost, inputs: ['value: baseValue'] },
    ];
    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    }).overrideComponent(ScaledChildComponent, {
      set: { hostDirectives },
    });
    const native = MockRender(
      '<scaled-child-value [childValue]="child" [baseValue]="base"></scaled-child-value>',
      { child: '7', base: '8' },
    );
    const original = ngMocks.findInstance(
      native,
      ScaledChildComponent,
    );
    const initialValue = original.value;
    const initialWrites = childWrites.slice();
    expect(ngMocks.findInstance(native, ValueHost).value).toBe('8');
    native.componentInstance.child = '9';
    native.componentInstance.base = '10';
    native.detectChanges();
    const updatedValue = original.value;
    const updatedWrites = childWrites.slice();
    expect(ngMocks.findInstance(native, ValueHost).value).toBe('10');
    TestBed.resetTestingModule();

    childWrites.length = 0;
    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    }).overrideComponent(ScaledChildComponent, {
      set: { hostDirectives },
    });
    const fixture = MockRender(
      ScaledChildComponent,
      undefined,
      false,
    );
    fixture.componentRef.setInput('childValue', '7');
    fixture.componentRef.setInput('baseValue', '8');
    fixture.detectChanges();

    // Match the exact order and number of writes from the literal template.
    const host = ngMocks.findInstance(fixture, ValueHost);
    expect(fixture.point.componentInstance.value).toBe(initialValue);
    expect(host.value).toBe('8');
    expect(childWrites).toEqual(initialWrites);

    fixture.componentRef.setInput('childValue', '9');
    fixture.componentRef.setInput('baseValue', '10');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.value).toBe(updatedValue);
    expect(host.value).toBe('10');
    expect(childWrites).toEqual(updatedWrites);
  });

  it('uses the selected alias transform for a write before the first check', () => {
    childWrites.length = 0;
    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    });
    const native = MockRender(
      '<scaled-child-value [childValue]="amount"></scaled-child-value>',
      { amount: '7' },
    );
    const original = ngMocks.findInstance(
      native,
      ScaledChildComponent,
    );
    const expectedWrites = childWrites.slice();
    expect(ngMocks.findInstance(native, ValueHost).value).toBe('7');
    TestBed.resetTestingModule();

    childWrites.length = 0;
    TestBed.configureTestingModule({
      imports: [ScaledChildComponent],
    });
    const fixture = MockRender(
      ScaledChildComponent,
      undefined,
      false,
    );
    // The inherited alias uses Number on the same field.
    fixture.componentRef.setInput('childValue', '7');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.value).toBe(
      original.value,
    );
    expect(ngMocks.input(fixture.point, 'childValue')).toBe(
      original.value,
    );
    expect(ngMocks.input(fixture.point, 'baseValue')).toBe(
      original.value,
    );
    expect(ngMocks.findInstance(fixture, ValueHost).value).toBe('7');
    expect(childWrites).toEqual(expectedWrites);
  });

  it('updates the shared field through both transformed aliases of a mock component', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(ChildValueComponent)],
    });
    const fixture = MockRender(
      '<child-value [baseValue]="first"></child-value><child-value [childValue]="second"></child-value>',
      { first: '4', second: '7' },
    );
    const [base, child] = ngMocks.findInstances(
      fixture,
      ChildValueComponent,
    );
    expect(base.value).toBe(4);
    expect(child.value).toBe(7);
    fixture.componentInstance.first = '8';
    fixture.componentInstance.second = '9';
    fixture.detectChanges();
    expect(base.value).toBe(8);
    expect(child.value).toBe(9);
  });

  it('keeps the effective property transform on a real complex-selector clone', async () => {
    await MockBuilder(TargetComponent);
    const fixture = MockRender(TargetComponent, { value: '4' });
    const target = fixture.point.componentInstance;

    expect(isMockOf(target, TargetComponent)).toBe(false);
    expect(target.value).toBe(4);
    expect(typeof target.value).toBe('number');
    expect(fixture.nativeElement.textContent).toContain('4');

    fixture.componentRef.setInput('value', '8');
    fixture.detectChanges();

    expect(target.value).toBe(8);
    expect(typeof target.value).toBe('number');
    expect(fixture.nativeElement.textContent).toContain('8');
    expect(componentInputs).toEqual([
      { name: 'value', transform: String },
    ]);
  });

  it('keeps the effective property transform when creating a MockComponent', async () => {
    const mock = MockComponent(TargetComponent);
    await TestBed.configureTestingModule({
      imports: [mock],
    }).compileComponents();
    const fixture = MockRender(
      '<target-metadata-transform [value]="value"></target-metadata-transform>',
      { value: '4' },
    );
    const target = ngMocks.findInstance(TargetComponent);

    expect(isMockOf(target, TargetComponent)).toBe(true);
    expect(target.value).toBe(4);
    expect(typeof target.value).toBe('number');

    fixture.componentInstance.value = '8';
    fixture.detectChanges();

    expect(target.value).toBe(8);
    expect(typeof target.value).toBe('number');
    expect(componentInputs).toEqual([
      { name: 'value', transform: String },
    ]);
  });

  it('clears the class-array transform when a real cloned property has no transform', async () => {
    await MockBuilder(UntransformedComponent);
    const fixture = MockRender(UntransformedComponent, { value: 4 });
    const target = fixture.point.componentInstance;

    expect(isMockOf(target, UntransformedComponent)).toBe(false);
    expect(target.value).toBe(4);
    expect(typeof target.value).toBe('number');

    fixture.componentRef.setInput('value', 8);
    fixture.detectChanges();

    expect(target.value).toBe(8);
    expect(typeof target.value).toBe('number');
    expect(fixture.nativeElement.textContent).toContain('8');
    expect(componentInputs).toEqual([
      { name: 'value', transform: String },
    ]);
  });

  it('clears the class-array transform when a mocked property has no transform', async () => {
    const mock = MockComponent(UntransformedComponent);
    await TestBed.configureTestingModule({
      imports: [mock],
    }).compileComponents();
    const fixture = MockRender(
      '<target-metadata-no-transform [value]="value"></target-metadata-no-transform>',
      { value: 4 },
    );
    const target = ngMocks.findInstance(UntransformedComponent);

    expect(isMockOf(target, UntransformedComponent)).toBe(true);
    expect(target.value).toBe(4);
    expect(typeof target.value).toBe('number');

    fixture.componentInstance.value = 8;
    fixture.detectChanges();

    expect(target.value).toBe(8);
    expect(typeof target.value).toBe('number');
    expect(componentInputs).toEqual([
      { name: 'value', transform: String },
    ]);
  });

  it('transforms a write to the original directive field through its public binding', async () => {
    await MockBuilder(TargetDirective);
    const fixture = MockRender(TargetDirective);
    const target = fixture.point.componentInstance;

    fixture.componentInstance.value = '8';
    fixture.detectChanges();

    expect(fixture.componentInstance.value).toBe('8');
    expect(target.value).toBe(8);
    expect(ngMocks.input(fixture.point, 'publicValue')).toBe(8);
  });

  it('preserves a class-array-only transform on a real directive clone', async () => {
    await MockBuilder(TargetDirective);
    const fixture = MockRender(TargetDirective, { publicValue: '4' });
    const target = fixture.point.componentInstance;

    expect(isMockOf(target, TargetDirective)).toBe(false);
    expect(target.value).toBe(4);
    expect(typeof target.value).toBe('number');

    fixture.componentRef.setInput('publicValue', '8');
    fixture.detectChanges();

    expect(target.value).toBe(8);
    expect(typeof target.value).toBe('number');
    expect(directiveInputs).toEqual([
      { name: 'value', alias: 'publicValue', transform: Number },
    ]);
  });

  it('preserves a class-array-only transform when creating a MockDirective', async () => {
    const mock = MockDirective(TargetDirective);
    await TestBed.configureTestingModule({
      imports: [mock],
    }).compileComponents();
    const fixture = MockRender(
      '<span metadataTransformedValue [publicValue]="value"></span>',
      { value: '4' },
    );
    const target = ngMocks.findInstance(TargetDirective);

    expect(isMockOf(target, TargetDirective)).toBe(true);
    expect(target.value).toBe(4);
    expect(typeof target.value).toBe('number');

    fixture.componentInstance.value = '8';
    fixture.detectChanges();

    expect(target.value).toBe(8);
    expect(typeof target.value).toBe('number');
    expect(directiveInputs).toEqual([
      { name: 'value', alias: 'publicValue', transform: Number },
    ]);
  });
});
