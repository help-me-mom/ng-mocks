import {
  Component,
  Directive,
  EventEmitter,
  isSignal,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_ASYNC_VALIDATORS,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

import { MockComponent } from '../mock-component/mock-component';
import { MockDirective } from '../mock-directive/mock-directive';
import { MockModule } from '../mock-module/mock-module';
import { MockPipe } from '../mock-pipe/mock-pipe';

import { extendClass } from './core.helpers';
import decorateMock from './decorate.mock';
import { isMockOf } from './func.is-mock-of';
import { Mock } from './mock';
import {
  MockAsyncValidatorProxy,
  MockControlValueAccessorProxy,
  MockValidatorProxy,
} from './mock-control-value-accessor-proxy';

class ParentClass {
  protected parentValue = true;

  public parentMethod(): boolean {
    return this.parentValue;
  }
}

@NgModule({
  providers: [
    {
      provide: 'MOCK',
      useValue: 'HELLO',
    },
  ],
})
class ChildModule extends ParentClass implements PipeTransform {
  protected childValue = true;

  public childMethod(): boolean {
    return this.childValue;
  }

  public transform(): string {
    return typeof this.childValue;
  }
}

@Component({
  standalone: false,
  template: '',
})
class ChildComponent
  extends ParentClass
  implements PipeTransform, ControlValueAccessor
{
  protected childValue = true;

  public childMethod(): boolean {
    return this.childValue;
  }

  public registerOnChange = (fn: any) => fn;

  public registerOnTouched = (fn: any) => fn;

  public setDisabledState = (isDisabled: boolean) => isDisabled;

  public transform(): string {
    return typeof this.childValue;
  }

  public writeValue(obj: any) {
    return obj;
  }
}

@Directive({
  selector: 'mock',
  standalone: false,
})
class ChildDirective
  extends ParentClass
  implements PipeTransform, ControlValueAccessor
{
  protected childValue = true;

  public childMethod(): boolean {
    return this.childValue;
  }

  public registerOnChange = (fn: any) => fn;

  public registerOnTouched = (fn: any) => fn;

  public setDisabledState = (isDisabled: boolean) => isDisabled;

  public transform(): string {
    return typeof this.childValue;
  }

  public writeValue(obj: any) {
    return obj;
  }
}

@Pipe({
  name: 'mock',
  standalone: false,
})
class ChildPipe extends ParentClass implements PipeTransform {
  protected childValue = true;

  public childMethod(): boolean {
    return this.childValue;
  }

  public transform(): string {
    return typeof this.childValue;
  }
}

describe('Mock', () => {
  const changeDetectorRef = {
    detectChanges: () => undefined,
  };

  it('should affect as MockModule', () => {
    const instance = new (MockModule(ChildModule))();
    expect(instance).toEqual(jasmine.any(ChildModule));
    expect(isMockOf(instance, ChildModule, 'm')).toEqual(true);
    expect(instance.parentMethod()).toBeUndefined(
      'mock to an empty function',
    );
    expect(instance.childMethod()).toBeUndefined(
      'mock to an empty function',
    );
  });

  it('should affect as MockComponent', () => {
    const proxy = new MockControlValueAccessorProxy(ChildComponent);
    const instance = new (MockComponent(ChildComponent))();
    expect(instance).toEqual(jasmine.any(ChildComponent));
    expect(isMockOf(instance, ChildComponent, 'c')).toEqual(true);

    proxy.instance = instance;
    const spy = jasmine.createSpy('spy');
    proxy.registerOnChange(spy);
    instance.__simulateChange('test');
    expect(spy).toHaveBeenCalledWith('test');

    expect(instance.parentMethod()).toBeUndefined();
    expect(instance.childMethod()).toBeUndefined();
  });

  it('should affect as MockDirective', () => {
    const proxy = new MockControlValueAccessorProxy(ChildComponent);
    const instance = new (MockDirective(ChildDirective))();
    expect(instance).toEqual(jasmine.any(ChildDirective));
    expect(isMockOf(instance, ChildDirective, 'd')).toEqual(true);

    proxy.instance = instance;
    const spy = jasmine.createSpy('spy');
    proxy.registerOnChange(spy);
    instance.__simulateChange('test');
    expect(spy).toHaveBeenCalledWith('test');

    expect(instance.parentMethod()).toBeUndefined();
    expect(instance.childMethod()).toBeUndefined();
  });

  it('attaches a lazy value accessor from rawValueAccessors', () => {
    const mockDef = MockComponent(ChildComponent);
    const proxy = new MockControlValueAccessorProxy(mockDef);
    const skippedProxy = new MockControlValueAccessorProxy(
      ChildComponent,
    );
    const ngControl = {
      _rawAsyncValidators: [],
      _rawValidators: [],
      rawValueAccessors: [skippedProxy, proxy],
      valueAccessor: proxy,
    };
    const instance = new mockDef(
      null as never,
      ngControl as never,
      changeDetectorRef as never,
    );

    expect(proxy.instance).toBe(instance);
    expect(skippedProxy.instance).toBeUndefined();

    const spy = jasmine.createSpy('spy');
    proxy.registerOnChange(spy);
    instance.__simulateChange('test');
    expect(spy).toHaveBeenCalledWith('test');
  });

  it('only reads proxies declared on the current View Engine node', () => {
    const mockDef = MockComponent(ChildComponent);
    const proxy = new MockControlValueAccessorProxy(mockDef);
    const elDef = {
      element: { publicProviders: {}, allProviders: {} },
    };
    elDef.element.publicProviders = {
      ancestor: { parent: {}, provider: { token: NG_VALIDATORS } },
    };
    elDef.element.allProviders = {
      accessor: {
        parent: elDef,
        provider: { token: NG_VALUE_ACCESSOR },
      },
    };
    const tokens: unknown[] = [];
    const get = (token: unknown) => {
      tokens.push(token);

      return [proxy];
    };
    const instance = new mockDef(
      { elDef, get } as never,
      { valueAccessor: null } as never,
      changeDetectorRef as never,
    );
    expect(proxy.instance).toBe(instance);
    expect(tokens).toEqual([NG_VALUE_ACCESSOR]);
  });

  it('attaches the accessor when the View Engine parent injector has no element', () => {
    const mockDef = MockComponent(ChildComponent);
    const proxy = new MockControlValueAccessorProxy(mockDef);
    // ViewContainerRef.parentInjector can have a null element definition.
    const injector = {
      elDef: null,
      get: (token: unknown) =>
        token === NG_VALUE_ACCESSOR ? [proxy] : [],
    };
    const instance = new mockDef(
      injector as never,
      { valueAccessor: null } as never,
      changeDetectorRef as never,
    );
    expect(proxy.instance).toBe(instance);
  });

  it('attaches a lazy value accessor from NG_VALUE_ACCESSOR', () => {
    const mockDef = MockComponent(ChildComponent);
    const proxy = new MockControlValueAccessorProxy(mockDef);
    const injector = {
      get: (token: any, fallback: any) =>
        token === NG_VALUE_ACCESSOR ? [proxy] : fallback,
    };
    const ngControl = {
      _rawAsyncValidators: [],
      _rawValidators: [],
      rawValueAccessors: [],
      valueAccessor: null,
    };
    const instance = new mockDef(
      injector as never,
      ngControl as never,
      changeDetectorRef as never,
    );

    expect(proxy.instance).toBe(instance);

    const spy = jasmine.createSpy('spy');
    proxy.registerOnTouched(spy);
    instance.__simulateTouch();
    expect(spy).toHaveBeenCalled();
  });

  it('attaches a lazy validator from NG_VALIDATORS', () => {
    const mockDef = MockComponent(ChildComponent);
    const proxy = new MockValidatorProxy(mockDef);
    const injector = {
      get: (token: any, fallback: any) =>
        token === NG_VALIDATORS ? [proxy] : fallback,
    };
    const ngControl = {
      _rawAsyncValidators: [],
      _rawValidators: [],
      rawValueAccessors: [],
      valueAccessor: null,
    };
    const instance = new mockDef(
      injector as never,
      ngControl as never,
      changeDetectorRef as never,
    );

    expect(proxy.instance).toBe(instance);

    const spy = jasmine.createSpy('spy');
    proxy.registerOnValidatorChange(spy);
    instance.__simulateValidatorChange();
    expect(spy).toHaveBeenCalled();
  });

  it('attaches a lazy async validator from NG_ASYNC_VALIDATORS', async () => {
    const mockDef = MockComponent(ChildComponent);
    const proxy = new MockAsyncValidatorProxy(mockDef);
    const injector = {
      get: (token: any, fallback: any) =>
        token === NG_ASYNC_VALIDATORS ? [proxy] : fallback,
    };
    const ngControl = {
      _rawAsyncValidators: [],
      _rawValidators: [],
      rawValueAccessors: [],
      valueAccessor: null,
    };
    const instance = new mockDef(
      injector as never,
      ngControl as never,
      changeDetectorRef as never,
    );

    expect(proxy.instance).toBe(instance);

    const spy = jasmine.createSpy('spy');
    proxy.registerOnValidatorChange(spy);
    instance.__simulateValidatorChange();
    expect(spy).toHaveBeenCalled();
    await expectAsync(proxy.validate({})).toBeResolvedTo(null);
  });

  it('ignores failing injector lookups for lazy form proxies', () => {
    const mockDef = MockComponent(ChildComponent);
    const injector = {
      get: () => {
        throw new Error('fail');
      },
    };
    const ngControl = {
      _rawAsyncValidators: [],
      _rawValidators: [],
      rawValueAccessors: [],
      valueAccessor: null,
    };

    expect(
      () =>
        new mockDef(
          injector as never,
          ngControl as never,
          changeDetectorRef as never,
        ),
    ).not.toThrow();
  });

  it('should affect as MockPipe', () => {
    const instance = new (MockPipe(ChildPipe))();
    expect(instance).toEqual(jasmine.any(ChildPipe));
    expect(isMockOf(instance, ChildPipe, 'p')).toEqual(true);
    expect(instance.parentMethod()).toBeUndefined();
    expect(instance.childMethod()).toBeUndefined();
  });
});

describe('Mock prototype', () => {
  @Component({
    selector: 'custom',
    standalone: false,
    template: '',
  })
  class CustomComponent implements ControlValueAccessor {
    public test = 'custom';

    public get test1(): string {
      return 'test1';
    }

    public set test2(value: string) {
      this.test = value;
    }

    public registerOnChange = (fn: any) => fn;

    public registerOnTouched = (fn: any) => fn;

    public setDisabledState = (isDisabled: boolean) => isDisabled;

    public testMethod(): string {
      return this.test;
    }

    public writeValue = (obj: any): void => obj;
  }

  it('should get all mock things and in the same time respect prototype', () => {
    const proxy = new MockControlValueAccessorProxy(CustomComponent);
    const mockDef = MockComponent(CustomComponent);
    const mock = new mockDef();
    expect(mock).toEqual(jasmine.any(CustomComponent));
    proxy.instance = mock;

    // checking that it was processed through Mock
    expect((mock as any).__ngMocksConfig).toBeDefined();
    expect((mock as any).__simulateChange).toBeDefined();

    // checking that it was processed through MockControlValueAccessor
    const spy = jasmine.createSpy('spy');
    proxy.registerOnChange(spy);
    mock.__simulateChange('test');
    expect(spy).toHaveBeenCalledWith('test');

    // properties are replaced with their mock objects too
    expect(mock.test1).toBeUndefined();
    (mock as any).test1 = 'MyCustomValue';
    expect(mock.test1).toEqual('MyCustomValue');

    // properties are replaced with their mock objects too
    expect(mock.test2).toBeUndefined();
    (mock as any).test2 = 'MyCustomValue';
    expect(mock.test2).toEqual('MyCustomValue');

    // properties are replaced with their mock objects too
    expect(mock.test).toBeUndefined();
    (mock as any).test = 'MyCustomValue';
    expect(mock.test).toEqual('MyCustomValue');
  });
});

describe('definitions', () => {
  it('preserves signal inputs when host metadata uses their property names', () => {
    class TargetComponent {}
    const testComponent = extendClass(Mock);
    decorateMock(testComponent, TargetComponent, {
      hostBindings: ['value'],
      hostListeners: ['required'],
      inputs: [
        { isSignal: true, name: 'value' },
        { isSignal: true, name: 'required', required: true },
      ],
    });

    const instance = TestBed.runInInjectionContext(
      () => new testComponent(),
    ) as Mock & {
      value: unknown;
      required: unknown;
    };
    expect(isSignal(instance.value)).toBe(true);
    expect(isSignal(instance.required)).toBe(true);
  });

  it('initializes signal inputs on mock instances', () => {
    class TargetComponent {}

    const testComponent = extendClass(Mock);
    decorateMock(testComponent, TargetComponent, {
      inputs: [
        'regular',
        {
          isSignal: true,
          name: 'value',
          transform: String,
        },
        {
          isSignal: true,
          name: 'required',
          required: true,
        },
        {
          isSignal: true,
          name: '__ngMocks',
        },
      ],
    });

    const instance: any = TestBed.runInInjectionContext(
      () => new testComponent(),
    );
    expect(instance.regular).toBeUndefined();
    expect(isSignal(instance.value)).toBe(true);
    expect(isSignal(instance.required)).toBe(true);
    expect(instance.value()).toBeUndefined();
    expect(() => instance.required()).toThrowError(/NG0950/);
    expect(instance.__ngMocks).toBe(true);
  });

  it('skips output properties from config', () => {
    class TargetComponent {}

    const testComponent = extendClass(Mock);
    decorateMock(testComponent, TargetComponent, {
      outputs: ['__ngMocksConfig', 'test'],
    });

    const instance: any = new testComponent();
    expect(instance.__ngMocksConfig).not.toEqual(
      jasmine.any(EventEmitter),
    );
    expect(instance.test).toEqual(jasmine.any(EventEmitter));
  });

  it('adds missed properties to the instance', () => {
    class TargetComponent {}

    class TestMock extends Mock {
      public get test(): boolean {
        return false;
      }
    }

    const testComponent = extendClass(TestMock);
    decorateMock(testComponent, TargetComponent);
    const instance: any = new testComponent();
    expect(
      Object.getOwnPropertyDescriptor(instance, 'test'),
    ).toBeDefined();
  });

  it('skips existing properties from mockOf', () => {
    class TargetComponent {
      public get test(): boolean {
        return true;
      }
    }

    class TestMock extends Mock {
      public get test(): boolean {
        return false;
      }
    }

    const testComponent = extendClass(TestMock);
    decorateMock(testComponent, TargetComponent);
    const instance: any = new testComponent();
    expect(instance.test).toEqual(false);
  });

  it('allows empty instance of MockControlValueAccessorProxy', () => {
    const proxy = new MockControlValueAccessorProxy();
    expect(() => proxy.registerOnChange(undefined)).not.toThrow();
    expect(() => proxy.registerOnTouched(undefined)).not.toThrow();
    expect(() => proxy.setDisabledState(true)).not.toThrow();
    expect(() => proxy.setDisabledState(false)).not.toThrow();
    expect(() => proxy.writeValue(undefined)).not.toThrow();
  });

  it('allows empty instance of MockValidatorProxy', () => {
    const proxy = new MockValidatorProxy();
    expect(() =>
      proxy.registerOnValidatorChange(undefined),
    ).not.toThrow();
    expect(() => proxy.validate(undefined)).not.toThrow();
  });

  it('allows empty instance of MockAsyncValidatorProxy', () => {
    const proxy = new MockAsyncValidatorProxy();
    expect(() =>
      proxy.registerOnValidatorChange(undefined),
    ).not.toThrow();
    expect(() => proxy.validate(undefined)).not.toThrow();
  });
});

// @see https://github.com/help-me-mom/ng-mocks/issues/15007
describe('Mock:host-bound outputs', () => {
  it('initializes aliased outputs separately from host-binding storage', () => {
    class TargetComponent {}

    const testComponent = extendClass(Mock);
    decorateMock(testComponent, TargetComponent, {
      hostBindings: ['event', 'label'],
      inputs: ['label'],
      outputs: ['event: changed'],
    });
    const first = new testComponent() as Mock & {
      event: EventEmitter<string>;
      label?: string;
    };
    const second = new testComponent() as Mock & {
      event: EventEmitter<string>;
    };
    const received: string[] = [];

    expect(first.event instanceof EventEmitter).toBe(true);
    expect(second.event instanceof EventEmitter).toBe(true);
    expect(first.event === second.event).toBe(false);
    first.event.subscribe(value => received.push(value));
    first.event.emit('sent');
    expect(received).toEqual(['sent']);
    expect(first.label).toBeUndefined();
    first.label = 'updated';
    expect(first.label).toBe('updated');
  });

  it('preserves an existing custom output accessor and does not call its setter', () => {
    class TargetComponent {}

    const emitter = new EventEmitter<string>();
    const writes: EventEmitter<string>[] = [];
    class TestMock extends Mock {
      public get event(): EventEmitter<string> {
        return emitter;
      }
      public set event(value: EventEmitter<string>) {
        writes.push(value);
      }
    }

    const testComponent = extendClass(TestMock);
    decorateMock(testComponent, TargetComponent, {
      hostBindings: ['event'],
      outputs: ['event'],
    });
    const instance = new testComponent();
    const received: string[] = [];
    instance.event.subscribe(value => received.push(value));
    instance.event.emit('custom');

    expect(instance.event === emitter).toBe(true);
    expect(received).toEqual(['custom']);
    expect(writes).toEqual([]);
  });

  it('preserves ordinary host-binding storage without configured outputs', () => {
    class TargetComponent {}

    const testComponent = extendClass(Mock);
    decorateMock(testComponent, TargetComponent, {
      hostBindings: ['label'],
      inputs: ['label'],
    });
    const instance = new testComponent() as Mock & { label?: string };

    expect(instance.label).toBeUndefined();
    instance.label = 'updated';
    expect(instance.label).toBe('updated');
  });
});
