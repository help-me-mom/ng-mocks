import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DebugElement,
  DebugNode,
  EventEmitter,
  Input,
  provideZoneChangeDetection,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { first } from 'rxjs/operators';

import { ngMocks } from '../mock-helper/mock-helper';
import { MockService } from '../mock-service/mock-service';

import { MockRender } from './mock-render';
import {
  MockRenderFactory,
  patchPointDetectChanges,
} from './mock-render-factory';
import {
  EmptyComponent,
  RenderRealComponent,
  WithoutSelectorComponent,
} from './mock-render.spec.fixtures';
import type {
  MockedComponentFixture,
  MockedDebugElement,
  MockedDebugNode,
} from './types';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
  template: '{{ content }}',
})
class OnPushWithoutSelectorComponent {
  @Input() public content = '';
}

describe('MockRender', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        RenderRealComponent,
        WithoutSelectorComponent,
        EmptyComponent,
        OnPushWithoutSelectorComponent,
      ],
    });
  });

  it('keeps the original change detection on fixtures without a separate host view', () => {
    const detectChanges = () => undefined;
    const fixture = { detectChanges };

    patchPointDetectChanges(fixture);

    expect(fixture.detectChanges).toBe(detectChanges);
  });

  it('checks an eager point without forcing checkNoChanges when disabled', () => {
    const calls: string[] = [];
    const checks: Array<boolean | undefined> = [];
    const point = { detectChanges: () => calls.push('point') };
    const fixture = {
      hostView: {},
      point: { injector: { get: () => point } },
      detectChanges: (check?: boolean) => {
        checks.push(check);
        calls.push('wrapper');
      },
      checkNoChanges: () => calls.push('check'),
    };

    patchPointDetectChanges(fixture);
    fixture.detectChanges(false);
    expect(calls).toEqual(['wrapper', 'point']);
    fixture.detectChanges();
    expect(calls).toEqual([
      'wrapper',
      'point',
      'wrapper',
      'point',
      'check',
    ]);
    expect(checks).toEqual([false, true]);
  });

  it('leaves an OnPush point in a separate view to the wrapper', () => {
    let checks = 0;
    const fixture = {
      hostView: {},
      point: {
        componentInstance: new OnPushWithoutSelectorComponent(),
        injector: {
          get: () => ({
            detectChanges: () => {
              checks += 1;
            },
          }),
        },
      },
      detectChanges: () => undefined,
    };

    patchPointDetectChanges(fixture);
    fixture.detectChanges();
    expect(checks).toBe(0);
  });

  it('keeps an OnPush point with a shadowed constructor on the wrapper check', () => {
    // The root runner normally checks both components through the same view.
    const componentInstance = new OnPushWithoutSelectorComponent();
    let reads = 0;
    Object.defineProperty(componentInstance, 'constructor', {
      get: () => {
        reads += 1;
        return Object;
      },
    });
    const checks: string[] = [];
    const fixture = {
      hostView: {},
      point: {
        componentInstance,
        injector: {
          get: () => ({ detectChanges: () => checks.push('point') }),
        },
      },
      detectChanges: () => checks.push('wrapper'),
      checkNoChanges: () => checks.push('check'),
    };

    patchPointDetectChanges(fixture);
    fixture.detectChanges();

    expect(checks).toEqual(['wrapper']);
    expect(reads).toBe(0);
  });

  it('does not check the wrapper a second time when it is also the point', () => {
    let checks = 0;
    const point = {
      injector: {
        get: () => ({ detectChanges: () => (checks += 1) }),
      },
    };
    const fixture = {
      hostView: {},
      debugElement: point,
      point,
      detectChanges: () => undefined,
    };

    patchPointDetectChanges(fixture);
    fixture.detectChanges();

    expect(checks).toBe(0);
  });

  it('checks a plain object point without reading its constructor field', () => {
    const componentInstance = {
      constructor: OnPushWithoutSelectorComponent,
    };
    const checks: string[] = [];
    const fixture = {
      hostView: {},
      point: {
        componentInstance,
        injector: {
          get: () => ({ detectChanges: () => checks.push('point') }),
        },
      },
      detectChanges: () => checks.push('wrapper'),
      checkNoChanges: () => checks.push('check'),
    };

    patchPointDetectChanges(fixture);
    fixture.detectChanges();

    expect(checks).toEqual(['wrapper', 'point', 'check']);
  });

  it('keeps wrapper checks when the point injector has no change detector', () => {
    let checks = 0;
    const fixture = {
      hostView: {},
      point: {
        injector: {
          get: () => {
            throw new Error('No change detector');
          },
        },
      },
      detectChanges: () => {
        checks += 1;
      },
    };

    patchPointDetectChanges(fixture);
    fixture.detectChanges();
    expect(checks).toBe(1);
  });

  it('respects no inputs and outputs', () => {
    const fixture = MockRender(EmptyComponent);
    expect(fixture.nativeElement.innerHTML).toEqual(
      '<empty>empty</empty>',
    );
  });

  it('respects observables', () => {
    const trigger = new Subject();
    const fixture = MockRender(RenderRealComponent, { trigger });
    let actual: any;
    trigger.subscribe(value => (actual = value));
    ngMocks.output(fixture.point, 'trigger').emit(true);
    trigger.complete();
    expect(actual).toEqual(true);
  });

  it('respects getters, setters and methods', () => {
    const fixture = MockRender(RenderRealComponent);
    fixture.componentInstance.nameProp = 'test';
    expect(fixture.point.componentInstance.nameProp).toEqual('test');
    expect(fixture.point.componentInstance.name()).toEqual('test');
    fixture.point.componentInstance.nameProp = '';
    expect(fixture.componentInstance.nameProp).toEqual('');
    expect(fixture.componentInstance.name()).toEqual('');
  });

  it('renders any template and respects dynamic params', () => {
    const trigger = jasmine.createSpy('mockClick');
    const assertPayload = {
      magic: Math.random(),
    };

    // Rendering custom template.
    const fixture = MockRender(
      `
        before
        <render-real-component (trigger)="trigger($event)" [content]="mockContent"></render-real-component>
        after
      `,
      {
        trigger,
        mockContent: 'injected content',
      },
    );
    expect(fixture).toBeTruthy();

    // Asserting inputs.
    expect(
      fixture.nativeElement.textContent.replace(/\s+/gim, ' ').trim(),
    ).toEqual('before injected content after');

    // Asserting dynamic changes on inputs.
    fixture.componentInstance.mockContent = 'dynamic content';
    fixture.detectChanges();
    expect(
      fixture.nativeElement.textContent.replace(/\s+/gim, ' ').trim(),
    ).toEqual('before dynamic content after');

    // Asserting outputs.
    const spanElement = fixture.debugElement.query(
      By.css('render-real-component span'),
    );
    expect(spanElement).toBeTruthy();
    spanElement.triggerEventHandler('click', assertPayload);
    expect(trigger).toHaveBeenCalledWith(assertPayload);
  });

  it('does not detect changes on fixture if detectChanges arg is false', () => {
    const fixture = MockRender(
      `
        before
        <render-real-component [content]="mockContent"></render-real-component>
        after
      `,
      {
        mockContent: 'injected content',
      },
      false,
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'injected content',
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'injected content',
    );
  });

  describe('zoneless', () => {
    ngMocks.ignoreOnConsole('warn');

    it('schedules input changes made through params', async () => {
      TestBed.configureTestingModule({
        declarations: [OnPushWithoutSelectorComponent],
        providers: [provideZonelessChangeDetection()],
      });
      const params = { content: 'initial' };
      const fixture = MockRender(
        OnPushWithoutSelectorComponent,
        params,
      );

      params.content = 'updated';
      await fixture.whenStable();

      expect(fixture.point.componentInstance.content).toEqual(
        'updated',
      );

      fixture.componentRef.setInput('content', 'from setInput');
      await fixture.whenStable();

      expect(params.content).toEqual('from setInput');
      expect(fixture.point.componentInstance.content).toEqual(
        'from setInput',
      );
    });

    it('schedules input changes through accessor params', async () => {
      TestBed.configureTestingModule({
        declarations: [OnPushWithoutSelectorComponent],
        providers: [provideZonelessChangeDetection()],
      });
      let content = 'initial';
      const params = Object.defineProperty({}, 'content', {
        configurable: true,
        enumerable: true,
        get: () => content,
        set: (value: string) => (content = value),
      }) as { content: string };
      const fixture = MockRender(
        OnPushWithoutSelectorComponent,
        params,
      );

      params.content = 'updated';
      await fixture.whenStable();

      expect(content).toEqual('updated');
      expect(fixture.point.componentInstance.content).toEqual(
        'updated',
      );
    });

    it('schedules input params added after factory creation', async () => {
      TestBed.configureTestingModule({
        declarations: [OnPushWithoutSelectorComponent],
        providers: [provideZonelessChangeDetection()],
      });
      const factory = MockRenderFactory(
        OnPushWithoutSelectorComponent,
        ['content'],
      );
      factory.configureTestBed();
      const params: { content?: string } = {};
      const fixture = factory(params);

      params.content = 'updated';
      await fixture.whenStable();

      expect(fixture.point.componentInstance.content).toEqual(
        'updated',
      );
    });

    it('keeps unsupported input param descriptors unchanged', () => {
      TestBed.configureTestingModule({
        declarations: [OnPushWithoutSelectorComponent],
        providers: [provideZonelessChangeDetection()],
      });
      const factory = MockRenderFactory(
        OnPushWithoutSelectorComponent,
        ['content'],
      );
      factory.configureTestBed();
      const fixed = Object.defineProperty({}, 'content', {
        configurable: false,
        enumerable: true,
        value: 'fixed',
        writable: true,
      }) as { content: string };
      const readonly = Object.defineProperty({}, 'content', {
        configurable: true,
        enumerable: true,
        value: 'readonly',
        writable: false,
      }) as { content: string };
      const getterOnly = Object.defineProperty({}, 'content', {
        configurable: true,
        enumerable: true,
        get: () => 'getter only',
      }) as { content: string };
      const prototype = Object.defineProperty({}, 'content', {
        configurable: false,
        value: 'inherited',
        writable: true,
      });
      const inherited = Object.create(prototype) as {
        content: string;
      };

      expect(factory(fixed).point.componentInstance.content).toEqual(
        'fixed',
      );
      expect(
        factory(readonly).point.componentInstance.content,
      ).toEqual('readonly');
      expect(
        factory(getterOnly).point.componentInstance.content,
      ).toEqual('getter only');
      expect(
        factory(inherited).point.componentInstance.content,
      ).toEqual('inherited');
    });

    it('supports zoneless detectChanges without checkNoChanges', () => {
      TestBed.configureTestingModule({
        declarations: [
          RenderRealComponent,
          WithoutSelectorComponent,
          EmptyComponent,
        ],
        providers: [provideZonelessChangeDetection()],
      });

      const fixture = MockRender(
        `
          <render-real-component [content]="mockContent"></render-real-component>
        `,
        {
          mockContent: 'injected content',
        },
        false,
      );
      const checkNoChanges = spyOn(
        fixture,
        'checkNoChanges',
      ).and.callThrough();

      expect((fixture as any).zonelessEnabled).toEqual(true);
      fixture.detectChanges(false);

      expect(checkNoChanges).not.toHaveBeenCalled();
      expect(fixture.nativeElement.textContent).toContain(
        'injected content',
      );
    });
  });

  it('supports zoneful detectChanges when zoneless is disabled', () => {
    TestBed.configureTestingModule({
      declarations: [
        RenderRealComponent,
        WithoutSelectorComponent,
        EmptyComponent,
      ],
      providers: [provideZoneChangeDetection()],
    });

    const fixture = MockRender(
      `
        <render-real-component [content]="mockContent"></render-real-component>
      `,
      {
        mockContent: 'injected content',
      },
      false,
    );

    expect((fixture as any).zonelessEnabled).toBeFalsy();
    fixture.detectChanges(false);

    expect(fixture.nativeElement.textContent).toContain(
      'injected content',
    );
  });

  it('respects explicit change detection component metadata', () => {
    const fixture = MockRender(OnPushWithoutSelectorComponent);

    expect(fixture.point.componentInstance).toEqual(
      jasmine.any(OnPushWithoutSelectorComponent),
    );
  });

  it('respects explicit change detection component overrides', () => {
    TestBed.overrideComponent(WithoutSelectorComponent, {
      set: {
        changeDetection: ChangeDetectionStrategy.OnPush,
      },
    });
    const fixture = MockRender(WithoutSelectorComponent);

    expect(fixture.point.componentInstance).toEqual(
      jasmine.any(WithoutSelectorComponent),
    );
  });

  it('binds inputs and outputs with a provided component', () => {
    const trigger = jasmine.createSpy('trigger');
    const fixture = MockRender(RenderRealComponent, {
      trigger,
      content: 'content',
    });
    expect(trigger).not.toHaveBeenCalled();
    const payload = {
      value: 'my very random string',
    };
    fixture.point.componentInstance.trigger.emit(payload);
    expect(trigger).toHaveBeenCalledWith(payload);
  });

  it('returns a pointer with a provided template', () => {
    const fixture: MockedComponentFixture<RenderRealComponent> =
      MockRender('<render-real-component></render-real-component>');
    // because template can include more than 1 component, be wrapped by any html element etc.
    expect(fixture.point).toBeDefined();
    expect(fixture.point.componentInstance).toEqual(
      jasmine.any(RenderRealComponent),
    );
  });

  it('returns pointer with a provided component', () => {
    const fixture = MockRender(RenderRealComponent);
    expect(fixture.point.componentInstance).toEqual(
      jasmine.any(RenderRealComponent),
    );
  });

  it('returns pointer with a provided component', () => {
    const mock = MockService(document);
    spyOn(mock, 'querySelector');
    MockRender(
      RenderRealComponent,
      {},
      {
        providers: [
          {
            provide: DOCUMENT,
            useValue: mock,
          },
        ],
      },
    );
    expect(mock.querySelector).toHaveBeenCalledWith('#test');
  });

  it('does render a component without selector', () => {
    const fixture = MockRender(WithoutSelectorComponent);
    expect(fixture.nativeElement.innerHTML).toContain(
      'WithoutSelectorComponent',
    );
  });

  it('assigns outputs to a literals', () => {
    const fixture = MockRender(RenderRealComponent, {
      trigger: undefined,
    });

    const expected = {
      value: Math.random(),
    };
    ngMocks
      .find(fixture.debugElement, 'span')
      .triggerEventHandler('click', expected);
    expect(fixture.componentInstance.trigger as any).toEqual(
      expected,
    );
  });

  it('assigns outputs to an EventEmitter', () => {
    const fixture = MockRender(RenderRealComponent, {
      trigger: new EventEmitter(),
    });

    const expected = {
      value: Math.random(),
    };
    let actual: any;
    fixture.componentInstance.trigger
      .pipe(first())
      .subscribe(value => (actual = value));
    ngMocks
      .find(fixture.debugElement, 'span')
      .triggerEventHandler('click', expected);
    expect(actual).toEqual(expected);
  });

  it('assigns DebugNodes and DebugElements to Mocks and back', () => {
    const debugNode = {} as any as DebugNode;
    const debugElement = {} as any as DebugElement;
    const mockDebugNode = {} as any as MockedDebugNode<string>;
    const mockDebugElement = {} as any as MockedDebugElement<string>;

    const debugNodeToMockedDebugNode: MockedDebugNode = debugNode;
    const debugElementToMockedDebugElement: MockedDebugElement =
      debugElement;
    const mockedDebugNodeToDebugNode: DebugNode = mockDebugNode;
    const mockedDebugElementToDebugElement: DebugElement =
      mockDebugElement;

    const valueNode: string = mockDebugNode.componentInstance;
    const valueElement: string = mockDebugElement.componentInstance;

    expect(debugNodeToMockedDebugNode).toBeDefined();
    expect(debugElementToMockedDebugElement).toBeDefined();
    expect(mockedDebugNodeToDebugNode).toBeDefined();
    expect(mockedDebugElementToDebugElement).toBeDefined();
    expect(valueNode).toBeUndefined();
    expect(valueElement).toBeUndefined();
  });
});
