import {
  Component,
  ContentChild,
  Directive,
  InjectionToken,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

let calls = 0;
const ACTION = new InjectionToken<() => void>('action');
const action = () => {
  calls += 1;
};

class Action {}

@Directive({
  selector: '[provideAction]',
  standalone: true,
  providers: [
    { provide: ACTION, useValue: action },
    { provide: Action, useExisting: ACTION },
    { provide: 'action', useExisting: ACTION },
  ],
})
class ActionDirective {}

@Component({
  selector: 'action-host',
  standalone: true,
  template: '',
})
class ActionHost {
  @ContentChild(ACTION) public action!: () => void;
  @ContentChild(Action) public alias!: () => void;
  @ContentChild('action') public named!: () => void;
  @ContentChild('absent, action') public alternate!: () => void;
  @ContentChild(ActionDirective, { read: ACTION })
  public readAction!: () => void;
  @ContentChild('body') public body!: TemplateRef<object>;
}

describe('ng-mocks-render:callback provider', () => {
  it('leaves callbacks from content providers untouched while rendering and hiding a template', () => {
    calls = 0;
    TestBed.configureTestingModule({
      imports: [MockComponent(ActionHost), ActionDirective],
    });
    const fixture = MockRender(
      '<action-host><span provideAction></span><ng-template #body>BODY</ng-template></action-host>',
    );
    const host = ngMocks.findInstance(fixture, ActionHost);
    expect(host.action).toBe(action);
    expect(host.alias).toBe(action);
    expect(host.named).toBe(action);
    expect(host.alternate).toBe(action);
    expect(host.readAction).toBe(action);
    expect(calls).toBe(0);

    ngMocks.render(host, host.body);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
    expect(calls).toBe(0);
    ngMocks.hide(host);
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(calls).toBe(0);

    host.action();
    expect(calls).toBe(1);
  });

  it('skips callback providers when the host shadows its constructor', () => {
    calls = 0;
    TestBed.configureTestingModule({
      imports: [MockComponent(ActionHost), ActionDirective],
    });
    const fixture = MockRender(
      '<action-host><span provideAction></span><ng-template #body>BODY</ng-template></action-host>',
    );
    const host = ngMocks.findInstance(fixture, ActionHost);
    expect(host.action).toBe(action);
    let reads = 0;
    Object.defineProperty(host, 'constructor', {
      configurable: true,
      get: () => {
        reads += 1;
        return Object;
      },
    });

    ngMocks.render(host, host.body);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
    ngMocks.hide(host);
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(calls).toBe(0);
    expect(reads).toBe(0);
  });
});
