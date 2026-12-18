import {
  Component,
  DebugElement,
  Directive,
  EventEmitter,
  forwardRef,
  Input,
  input,
  InjectionToken,
  Injector,
  isSignal,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import coreDefineProperty from '../common/core.define-property';
import decorateMock from '../common/decorate.mock';
import { Mock } from '../common/mock';
import { MockComponent } from '../mock-component/mock-component';
import { MockRender } from '../mock-render/mock-render';

import detectSelectorsFromNode from './crawl/detect-selectors-from-node';
import { ngMocks } from './mock-helper';

@Component({
  selector: 'target-output-attributes',
  standalone: false,
  template: '',
})
class TargetComponent {
  // The source unit supplies compiler-equivalent model metadata. Real authoring
  // functions are exercised by the compiled mock-render-metadata spread cases.
  @Input({ alias: 'value', isSignal: true } as never)
  @Output('valueChange')
  public readonly valueChange = input<string>();
}

describe('mock-helper:attributes', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    }).compileComponents(),
  );

  it('prefers the owner when older Ivy tuples mix host and direct bindings', () => {
    @Directive({ standalone: true })
    class HostDirective {
      @Input() public original = 'host';
      @Output() public changed = new EventEmitter<string>();
    }

    @Directive({ standalone: true })
    class OwnerDirective {
      @Input('shared') public value = 'owner';
      @Output('sharedChange') public update =
        new EventEmitter<string>();
    }

    // Modern Ivy stores host bindings separately. Older versions list the private names together.
    const node = new DebugElement(document.createElement('div'));
    const owner = new OwnerDirective();
    coreDefineProperty(node, 'providerTokens', [
      HostDirective,
      OwnerDirective,
    ]);
    coreDefineProperty(node, 'injector', {
      _lView: { 5: new HostDirective(), 6: owner },
      _tNode: {
        directiveStart: 5,
        directiveEnd: 7,
        inputs: { shared: [5, 'original', 0, 6, 'value', 0] },
        outputs: { sharedChange: [5, 'changed', 6, 'update'] },
      },
    });

    expect(ngMocks.input(node, 'shared')).toBe('owner');
    expect(ngMocks.output(node, 'sharedChange')).toBe(owner.update);
  });

  it('skips unreadable directive metadata in the View Engine provider map', () => {
    // The root suite runs on Ivy. Simulate a View Engine node with a
    // provider-only token followed by two local directive definitions.
    @Directive({ selector: '[other]' })
    class OtherDirective {
      @Input() public value = 'provider';
    }

    class BrokenDirective {
      public static get ɵdir(): never {
        throw new Error('unreadable metadata');
      }
    }

    @Directive({ selector: '[attached]' })
    class AttachedDirective {
      @Input() public value = 'attached';
    }

    const node = new DebugElement(document.createElement('div'));
    const injector = Injector.create({
      providers: [
        { provide: OtherDirective, useValue: new OtherDirective() },
        {
          provide: AttachedDirective,
          useValue: new AttachedDirective(),
        },
      ],
    });
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      other: {
        parent: elDef,
        flags: 256,
        provider: { token: OtherDirective },
      },
      broken: {
        parent: elDef,
        flags: 16_384,
        provider: { token: BrokenDirective },
      },
      attached: {
        parent: elDef,
        flags: 16_384,
        provider: { token: AttachedDirective },
      },
    };
    coreDefineProperty(injector, 'elDef', elDef);
    coreDefineProperty(node, 'injector', injector);

    expect(ngMocks.input(node, 'value')).toBe('attached');
    expect(detectSelectorsFromNode(node)).toEqual([
      ['[attached]'],
      [],
    ]);
  });

  it('finds each aliased mock output without selecting another emitter', () => {
    @Component({
      selector: 'target-multiple-outputs',
      standalone: false,
      template: '',
    })
    class OutputsComponent {
      @Output('publicFirst') public readonly first =
        new EventEmitter<number>();
      @Output('publicSecond') public readonly second =
        new EventEmitter<number>();
    }

    TestBed.configureTestingModule({
      declarations: [MockComponent(OutputsComponent)],
    });
    const firstValues: number[] = [];
    const secondValues: number[] = [];
    MockRender(
      `<target-multiple-outputs
        (publicFirst)="firstValues.push($event)"
        (publicSecond)="secondValues.push($event)">
      </target-multiple-outputs>`,
      { firstValues, secondValues },
    );
    const target = ngMocks.find(OutputsComponent);
    const first = ngMocks.output(target, 'publicFirst');
    const second = ngMocks.output(target, 'publicSecond');

    expect(first).toBe(target.componentInstance.first);
    expect(second).toBe(target.componentInstance.second);
    expect(first).not.toBe(second);

    first.emit(1);
    second.emit(2);

    expect(firstValues).toEqual([1]);
    expect(secondValues).toEqual([2]);
  });

  it('renders the declared bindings of a custom mock without generated binding lists', () => {
    @Component({
      selector: 'target-custom-render',
      standalone: false,
      template: '',
    })
    class SourceComponent {}

    @Component({
      selector: 'target-custom-render',
      standalone: false,
      template: '',
    })
    class CustomMock extends Mock {
      @Input('publicValue') public value = '';
      @Output('publicChanged') public readonly changed =
        new EventEmitter<string>();
    }

    decorateMock(CustomMock, SourceComponent);
    TestBed.configureTestingModule({ declarations: [CustomMock] });
    const values: string[] = [];
    const fixture = MockRender(CustomMock, {
      publicValue: 'bound',
      publicChanged: (value: string) => values.push(value),
    });
    expect(fixture.point.componentInstance.value).toBe('bound');
    fixture.point.componentInstance.changed.emit('edit');
    expect(values).toEqual(['edit']);
  });

  it('uses declared output metadata when a custom mock has no output configuration', () => {
    @Component({
      selector: 'target-custom-output',
      standalone: false,
      template: '',
    })
    class OutputComponent {
      @Output('publicChanged') public readonly changed =
        new EventEmitter<number>();
    }

    @Component({
      // eslint-disable-next-line @angular-eslint/no-outputs-metadata-property
      outputs: ['changed:publicChanged'],
      providers: [
        {
          provide: OutputComponent,
          useExisting: forwardRef(() => CustomMock),
        },
      ],
      selector: 'target-custom-output',
      standalone: false,
      template: '',
    })
    class CustomMock extends Mock {
      public readonly changed = new EventEmitter<number>();
    }

    decorateMock(CustomMock, OutputComponent);
    TestBed.configureTestingModule({ declarations: [CustomMock] });
    const values: number[] = [];
    MockRender(
      '<target-custom-output (publicChanged)="values.push($event)"></target-custom-output>',
      { values },
    );
    const target = ngMocks.find(OutputComponent);
    const instance = target.componentInstance;
    const emitter = ngMocks.output(target, 'publicChanged');

    expect((instance as any).__ngMocksConfig.outputs).toBeUndefined();
    expect(emitter).toBe(instance.changed);

    emitter.emit(2);

    expect(values).toEqual([2]);
  });

  it('skips unrelated provider aliases before looking up a child input or output', () => {
    const parentToken = new InjectionToken<ParentDirective>(
      'parent-attributes',
    );

    @Directive({
      providers: [
        {
          provide: parentToken,
          useExisting: forwardRef(() => ParentDirective),
        },
      ],
      selector: '[parentAttributes]',
      standalone: false,
    })
    class ParentDirective {}

    @Directive({
      providers: [
        { provide: parentToken, useExisting: ParentDirective },
      ],
      selector: '[childAttributes]',
      standalone: false,
    })
    class ChildDirective {
      @Input('publicValue') public value = 0;
      @Output('publicChanged') public readonly changed =
        new EventEmitter<number>();
    }

    TestBed.configureTestingModule({
      declarations: [ParentDirective, ChildDirective],
    });
    const values: number[] = [];
    MockRender(
      `<div parentAttributes>
        <span childAttributes [publicValue]="value" (publicChanged)="values.push($event)"></span>
      </div>`,
      { value: 1, values },
    );
    const parent = ngMocks.find('[parentAttributes]');
    const child = ngMocks.find('[childAttributes]');

    // This local token resolves to an inherited instance, which ngMocks.get excludes.
    expect(child.injector.get(parentToken)).toBe(
      parent.injector.get(parentToken),
    );
    expect(child.providerTokens.indexOf(parentToken)).toBeLessThan(
      child.providerTokens.indexOf(ChildDirective),
    );
    expect(() => ngMocks.get(child, parentToken)).toThrow();
    expect(ngMocks.input(child, 'publicValue')).toBe(1);
    expect(ngMocks.output(child, 'publicChanged')).toBe(
      ngMocks.get(child, ChildDirective).changed,
    );

    ngMocks.output(child, 'publicChanged').emit(2);

    expect(values).toEqual([2]);
  });

  it('finds a model emitter through its public alias while keeping input lookup on the signal', () => {
    const values: string[] = [];
    const fixture = MockRender(
      '<target-output-attributes [value]="value" (valueChange)="values.push($event)"></target-output-attributes>',
      { value: 'initial', values },
    );
    const target = ngMocks.find(TargetComponent);
    const inputSignal = target.componentInstance.valueChange;
    const emitter = ngMocks.output(target, 'valueChange');

    expect(isSignal(inputSignal)).toBe(true);
    expect(ngMocks.input(target, 'value')).toBe('initial');
    expect(emitter).not.toBe(inputSignal as never);

    emitter.emit('child');
    fixture.componentInstance.value = 'parent';
    fixture.detectChanges();

    expect(values).toEqual(['child']);
    expect(target.componentInstance.valueChange).toBe(inputSignal);
    expect(ngMocks.input(target, 'value')).toBe('parent');
  });
});
