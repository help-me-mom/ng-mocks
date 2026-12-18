import {
  Component,
  Directive,
  EventEmitter,
  HostBinding,
  HostListener,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[metadataHost]',
  standalone: true,
})
class HostDirective {
  @HostBinding('attr.data-value')
  @Input()
  public value = 'default';

  @Output() public readonly changed = new EventEmitter<string>();

  @HostListener('click')
  public click(): void {
    this.changed.emit(this.value);
  }
}

@Component({
  hostDirectives: [
    {
      directive: HostDirective,
      inputs: ['value: publicValue'],
      outputs: ['changed: publicChanged'],
    },
  ],
  selector: 'metadata-host[first], metadata-host[second]',
  standalone: true,
  template: '',
})
class TargetComponent {}

@Directive({
  standalone: true,
  hostDirectives: [
    {
      directive: HostDirective,
      inputs: ['value: exposed'],
      outputs: ['changed: sent'],
    },
  ],
})
class RelayDirective {}

@Component({
  selector: 'metadata-nested-host',
  standalone: true,
  template: '',
  hostDirectives: [RelayDirective],
})
class NestedComponent {}

@Directive({
  standalone: true,
  inputs: ['value: childAlias'],
})
class ChildHostDirective extends HostDirective {}

describe('mock-render-metadata:host input aliases', () => {
  it('retains the installed wrapper when a nested host receives a mock', () => {
    const render = MockRenderFactory(NestedComponent);
    render.configureTestBed();
    const wrapper = render.declaration;
    TestBed.configureTestingModule({
      imports: [MockComponent(NestedComponent)],
    });
    const fixture = render();
    expect(render.declaration).toBe(wrapper);
    fixture.componentRef.setInput('exposed', 'next');
    fixture.detectChanges();
    expect(ngMocks.input(fixture.point, 'exposed')).toBe('next');
  });

  it('preserves a class binding when a host also receives the inherited alias', () => {
    @Directive({ standalone: true })
    class BasePanel {
      @Input('panelClass') public css: string | null = '';
    }

    @Directive({
      selector: 'section',
      standalone: true,
      hostDirectives: [
        { directive: HostDirective, inputs: ['value: panelClass'] },
      ],
      inputs: ['css: class'],
    })
    class PanelDirective extends BasePanel {}

    TestBed.configureTestingModule({ imports: [PanelDirective] });
    const fixture = MockRender(PanelDirective, undefined, false);
    fixture.componentRef.setInput('class', 'wide');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.css).toBe('wide');
    expect(
      ngMocks.findInstance(fixture, HostDirective).value,
    ).toBeNull();
  });

  it('lets Angular report a missing host input', () => {
    TestBed.configureTestingModule({
      imports: [NestedComponent],
    }).overrideComponent(NestedComponent, {
      set: {
        hostDirectives: [
          { directive: HostDirective, inputs: ['missing'] },
        ],
      },
    });

    let message = '';
    try {
      MockRender(NestedComponent);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(
      'does not have an input with a public name of missing',
    );
  });

  it('keeps a write to the earlier alias of an inherited host input', () => {
    // Both names exposed by the owner write to the same field on the host.
    const hostDirectives = [
      {
        directive: ChildHostDirective,
        inputs: ['childAlias: childValue', 'value: baseValue'],
      },
    ];
    TestBed.configureTestingModule({
      imports: [NestedComponent],
    }).overrideComponent(NestedComponent, {
      set: { hostDirectives },
    });
    const native = MockRender(
      '<metadata-nested-host [childValue]="amount"></metadata-nested-host>',
      { amount: 'first' },
    );
    const original = ngMocks.findInstance(native, ChildHostDirective);
    expect(original.value).toBe('first');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [NestedComponent],
    }).overrideComponent(NestedComponent, {
      set: { hostDirectives },
    });
    const fixture = MockRender(NestedComponent, undefined, false);
    fixture.componentRef.setInput('childValue', 'first');
    fixture.detectChanges();

    const host = ngMocks.findInstance(fixture, ChildHostDirective);
    expect(host.value).toBe(original.value);
    expect(ngMocks.input(fixture.point, 'baseValue')).toBe('first');
    expect(fixture.point.nativeElement.dataset.value).toBe('first');
  });
});

describe('mock-render-metadata:shared host input aliases', () => {
  @Directive({
    standalone: true,
    inputs: ['value: otherAlias'],
  })
  class OtherHostDirective extends HostDirective {
    @Input() public title = 'initial';
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NestedComponent],
    }).overrideComponent(NestedComponent, {
      set: {
        hostDirectives: [
          {
            directive: ChildHostDirective,
            inputs: ['childAlias: childValue', 'value: shared'],
          },
          {
            directive: OtherHostDirective,
            inputs: [
              'otherAlias: otherValue',
              'value: shared',
              'title',
            ],
          },
        ],
      },
    });
  });

  it('initializes only the other host to null when one alias is supplied', () => {
    const fixture = MockRender(NestedComponent, undefined, false);
    fixture.componentRef.setInput('childValue', 'first');
    fixture.detectChanges();

    // The implicit shared binding must leave the explicit write intact.
    const child = ngMocks.findInstance(fixture, ChildHostDirective);
    const other = ngMocks.findInstance(fixture, OtherHostDirective);
    expect(child.value).toBe('first');
    expect(other.value).toBeNull();
    expect(other.title).toBeNull();

    fixture.componentRef.setInput('shared', null);
    fixture.detectChanges();
    expect(child.value).toBeNull();
    expect(other.value).toBeNull();
  });

  it('writes to both hosts when only the shared alias is supplied', () => {
    const fixture = MockRender(NestedComponent, undefined, false);
    fixture.componentRef.setInput('shared', 'both');
    fixture.detectChanges();

    const child = ngMocks.findInstance(fixture, ChildHostDirective);
    const other = ngMocks.findInstance(fixture, OtherHostDirective);
    expect(child.value).toBe('both');
    expect(other.value).toBe('both');

    fixture.componentRef.setInput('otherValue', null);
    fixture.detectChanges();
    expect(child.value).toBe('both');
    expect(other.value).toBeNull();
  });

  it('keeps independent writes when two host directives share a second alias', () => {
    const fixture = MockRender(NestedComponent, undefined, false);
    fixture.componentRef.setInput('childValue', 'first');
    fixture.componentRef.setInput('otherValue', 'second');
    fixture.detectChanges();

    const child = ngMocks.findInstance(fixture, ChildHostDirective);
    const other = ngMocks.findInstance(fixture, OtherHostDirective);
    expect(child.value).toBe('first');
    expect(other.value).toBe('second');

    fixture.componentRef.setInput('shared', 'both');
    fixture.detectChanges();
    expect(child.value).toBe('both');
    expect(other.value).toBe('both');
  });
});

describe('mock-render-metadata:nested-host-directives', () => {
  beforeEach(() =>
    MockBuilder([NestedComponent, RelayDirective, HostDirective]),
  );

  it('refreshes a delayed factory after changing nested host aliases', () => {
    const render = MockRenderFactory(
      NestedComponent,
      ['renamed', 'changed'],
      {
        configureTestBed: false,
      },
    );
    TestBed.overrideDirective(RelayDirective, {
      set: {
        hostDirectives: [
          {
            directive: HostDirective,
            inputs: ['value: renamed'],
            outputs: ['changed'],
          },
        ],
      },
    });

    const events: string[] = [];
    const fixture = render({
      renamed: 'bound',
      changed: (value: string) => events.push(value),
    });
    const host = ngMocks.findInstance(fixture, HostDirective);
    expect(host.value).toBe('bound');
    ngMocks.trigger(fixture.point, 'click');
    expect(events).toEqual(['bound']);
  });

  it('binds aliases exposed by a nested host directive', () => {
    const events: string[] = [];
    const fixture = MockRender(NestedComponent, {
      exposed: 'initial',
      sent: (value: string) => events.push(value),
    });
    const host = ngMocks.findInstance(fixture, HostDirective);

    expect(host.value).toBe('initial');
    ngMocks.trigger(fixture.point, 'click');
    expect(events).toEqual(['initial']);
  });
});

describe('mock-render-metadata:host-directives', () => {
  beforeEach(() => MockBuilder([TargetComponent, HostDirective]));

  it('registers inherited host directives once and preserves exposed bindings', () => {
    const changed =
      typeof jest === 'undefined' ? jasmine.createSpy() : jest.fn();
    const fixture = MockRender(TargetComponent, {
      publicChanged: changed,
      publicValue: 'initial',
    });
    const directive = ngMocks.findInstance(HostDirective);

    expect(ngMocks.findInstances(HostDirective)).toEqual([directive]);
    expect(directive.value).toEqual('initial');
    expect(fixture.point.nativeElement.dataset.value).toEqual(
      'initial',
    );
    ngMocks.trigger(fixture.point, 'click');
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledWith('initial');

    fixture.componentInstance.publicValue = 'updated';
    fixture.detectChanges();
    expect(directive.value).toEqual('updated');
    expect(fixture.point.nativeElement.dataset.value).toEqual(
      'updated',
    );
    ngMocks.trigger(fixture.point, 'click');
    expect(changed).toHaveBeenCalledTimes(2);
    expect(changed).toHaveBeenCalledWith('updated');
  });
});
