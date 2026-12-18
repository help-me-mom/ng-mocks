import { Component, EventEmitter } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockNgDef,
  MockComponent,
  MockRender,
  ngMocks,
} from 'ng-mocks';

// @see https://github.com/help-me-mom/ng-mocks/issues/15004
describe('issue-15004:pending', () => {
  // Save the current queue before registering the dynamic component.
  beforeEach(() => TestBed.compileComponents());

  it('creates a mock while the original template is unresolved', () => {
    const templateUrl = 'pending-issue-15004.html';
    class PendingComponent {}
    Component({
      selector: 'pending-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(PendingComponent);

    const mock = MockComponent(PendingComponent);

    expect(isMockNgDef(mock, 'c')).toBe(true);
  });

  it('creates a mock across a plain class that inherits an unresolved template', () => {
    // Keep the shorthand so older Jest transforms leave the resource for Angular.
    let templateUrl = 'pending-base-issue-15004.html';
    class BaseComponent {}
    Component({
      selector: 'pending-base',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(BaseComponent);

    // The intermediate class inherits the base definition without its own annotation.
    class PlainIntermediate extends BaseComponent {}
    class ChildComponent extends PlainIntermediate {}
    templateUrl = 'pending-child-issue-15004.html';
    Component({
      selector: 'pending-child',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(ChildComponent);

    const mock = MockComponent(ChildComponent);

    expect(isMockNgDef(mock, 'c')).toBe(true);
  });

  it('renders a mock of an inline child while its base template is unresolved', async () => {
    const templateUrl = 'pending-parent-issue-15004.html';
    class BaseComponent {}
    Component({
      selector: 'pending-parent',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(BaseComponent);

    // Compiling the inline child also reads the definition of its base.
    class ChildComponent extends BaseComponent {}
    Component({
      selector: 'inline-child',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: 'inline',
    })(ChildComponent);

    const mock = MockComponent(ChildComponent);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [mock] });
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(mock);
    fixture.detectChanges();

    expect(fixture.componentInstance instanceof ChildComponent).toBe(
      true,
    );
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('matches Angular when a repeated field shares an alias while the template is pending', async () => {
    class Fields {
      public left = '';
      public right = '';
      public readonly leftChanged = new EventEmitter<string>();
      public readonly rightChanged = new EventEmitter<string>();
    }
    // Ivy updates the alias of the first field without moving it after the second field.
    const bindings = {
      inputs: ['left: old', 'right: shared', 'left: shared'],
      outputs: [
        'leftChanged: oldChange',
        'rightChanged: sent',
        'leftChanged: sent',
      ],
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    };
    class InlineComponent extends Fields {}
    Component({
      ...bindings,
      selector: 'inline-fields',
      template: '',
    })(InlineComponent);
    class PendingComponent extends Fields {}
    const templateUrl = 'pending-fields-issue-15004.html';
    Component({
      ...bindings,
      selector: 'pending-fields',
      templateUrl,
    })(PendingComponent);

    const mock = MockComponent(PendingComponent);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [InlineComponent, mock],
    });
    await TestBed.compileComponents();
    const events: string[] = [];
    const fixture = MockRender(
      '<inline-fields shared="bound" (sent)="events.push($event)"></inline-fields>' +
        '<pending-fields shared="bound" (sent)="events.push($event)"></pending-fields>',
      { events },
    );
    const real = ngMocks.findInstance(fixture, InlineComponent);
    const target = ngMocks.findInstance(fixture, PendingComponent);
    expect(target.left === 'bound').toBe(real.left === 'bound');
    expect(target.right === 'bound').toBe(real.right === 'bound');
    real.leftChanged.emit('left');
    real.rightChanged.emit('right');
    target.leftChanged.emit('left');
    target.rightChanged.emit('right');
    expect(events.length).toBe(2);
    expect(events[1]).toBe(events[0]);
  });

  it('creates a mock while an inline template awaits its stylesheet', () => {
    const styleUrls = ['pending-issue-15004.css'];
    class StyledComponent {}
    Component({
      selector: 'styled-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: 'inline',
      styleUrls,
    })(StyledComponent);

    const mock = MockComponent(StyledComponent);

    expect(isMockNgDef(mock, 'c')).toBe(true);
  });

  it('creates a mock after TestBed drops the unresolved template from its queue', async () => {
    const templateUrl = 'reset-issue-15004.html';
    class ResetComponent {}
    Component({
      selector: 'reset-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(ResetComponent);
    TestBed.resetTestingModule();

    const mock = MockComponent(ResetComponent);
    TestBed.configureTestingModule({ declarations: [mock] });
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(mock);
    fixture.detectChanges();

    expect(fixture.componentInstance instanceof ResetComponent).toBe(
      true,
    );
  });

  // Angular 9–11 also run this suite with View Engine. Only Ivy inherits
  // class binding arrays and supports projection without query metadata.
  @Component({
    template: '',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  })
  class MetadataComponent {}

  if (
    !(
      MetadataComponent as typeof MetadataComponent & {
        ɵcmp?: unknown;
      }
    ).ɵcmp
  ) {
    it('needs Ivy declaration metadata for inheritance and fallback views', () => {
      expect('ɵcmp' in MetadataComponent).toBe(false);
    });

    return;
  }

  it('binds class metadata inherited from a parent with a pending template', async () => {
    class BaseComponent {
      public value = '';
      public readonly changed = new EventEmitter<string>();
    }
    const templateUrl = 'parent-bindings-issue-15004.html';
    Component({
      selector: 'parent-bindings',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
      inputs: ['value: inherited'],
      outputs: ['changed: inheritedChange'],
    })(BaseComponent);
    class Intermediate extends BaseComponent {}
    class ChildComponent extends Intermediate {}
    Component({
      selector: 'child-bindings',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
    })(ChildComponent);

    const mock = MockComponent(ChildComponent);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [mock] });
    await TestBed.compileComponents();
    const values: string[] = [];
    MockRender(
      '<child-bindings [inherited]="label" (inheritedChange)="values.push($event)"></child-bindings>',
      {
        label: 'bound',
        values,
      },
    );
    const child = ngMocks.findInstance(ChildComponent);
    expect(child.value).toBe('bound');
    child.changed.emit('edit');
    expect(values).toEqual(['edit']);
  });

  it('renders and hides a projected template without compiling the pending source', async () => {
    const templateUrl = 'projected-issue-15004.html';
    class ShellComponent {}
    Component({
      selector: 'pending-shell',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(ShellComponent);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [MockComponent(ShellComponent)],
    });
    await TestBed.compileComponents();
    const fixture = MockRender(
      '<pending-shell><ng-template #body>projected</ng-template></pending-shell>',
    );
    const shell = ngMocks.findInstance(fixture, ShellComponent);
    ngMocks.render(shell, ngMocks.findTemplateRef(fixture, 'body'));
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('projected');
    ngMocks.hide(shell);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('');
  });
});
