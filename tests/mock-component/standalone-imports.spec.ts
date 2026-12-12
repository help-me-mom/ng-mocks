import { Component, forwardRef, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'mock-component-import-child',
  standalone: true,
  template: 'real:{{ value }}',
})
class ChildComponent {
  public static constructed = 0;

  @Input() public value = '';

  public constructor() {
    ChildComponent.constructed += 1;
  }
}

@Component({
  selector: 'mock-component-import-host',
  standalone: true,
  imports: [ChildComponent],
  template:
    '<mock-component-import-child [value]="value"></mock-component-import-child>',
})
class HostComponent {
  public value = 'bound';
}

@Component({
  selector: 'mock-component-import-child',
  standalone: true,
  host: { 'data-native-replacement': '' },
  template: 'replacement:{{ value }}',
})
class ReplacementComponent {
  @Input() public value = '';
}

@Component({
  selector: 'forward-import-host',
  standalone: true,
  imports: [forwardRef(() => ChildComponent)],
  template:
    '<mock-component-import-child value="test"></mock-component-import-child>',
})
class ForwardHost {}

describe('MockComponent:standalone imports', () => {
  beforeEach(() => {
    ChildComponent.constructed = 0;
  });

  it('uses the supplied class for a forward-referenced import', async () => {
    const mock = MockComponent(ChildComponent);
    await TestBed.configureTestingModule({
      imports: [ForwardHost, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(ForwardHost);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);
    expect(child.providerTokens).toContain(mock);
    expect(child.componentInstance.value).toBe('test');
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('accepts a forward reference next to a mock', () => {
    TestBed.configureTestingModule({
      imports: [
        forwardRef(() => HostComponent),
        MockComponent(ChildComponent),
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
  });

  it('mocks forward references in shallow imports', async () => {
    await MockBuilder(ForwardHost);
    const fixture = TestBed.createComponent(ForwardHost);
    fixture.detectChanges();
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('retains the explicit mock class and restores the real import on reset', async () => {
    const mock = MockComponent(ChildComponent);
    expect(MockComponent(ChildComponent)).toBe(mock);
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);

    // Being a mock of the same source is insufficient: callers supplied this class.
    expect(isMockOf(child.componentInstance, ChildComponent)).toBe(
      true,
    );
    expect(child.providerTokens).toContain(mock);
    expect(child.injector.get(mock, null)).toBe(
      child.componentInstance,
    );
    expect(child.componentInstance.value).toBe('bound');
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ChildComponent.constructed).toBe(0);

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    }).compileComponents();
    const realFixture = TestBed.createComponent(HostComponent);
    realFixture.detectChanges();
    const real = ngMocks.find(realFixture, ChildComponent);

    expect(isMockOf(real.componentInstance, ChildComponent)).toBe(
      false,
    );
    expect(real.componentInstance instanceof ChildComponent).toBe(
      true,
    );
    expect(real.componentInstance.value).toBe('bound');
    expect(ngMocks.formatText(realFixture)).toBe('real:bound');
    expect(ChildComponent.constructed).toBe(1);
  });

  it('removes both automatic and native occurrences when the installed mock is named explicitly', async () => {
    const mock = MockComponent(ChildComponent);
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    })
      .overrideComponent(HostComponent, { add: { imports: [mock] } })
      .overrideComponent(HostComponent, {
        remove: { imports: [mock] },
        add: { imports: [ReplacementComponent] },
      })
      .compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('replacement:bound');
    expect(ngMocks.find(fixture, ChildComponent, null)).toBeNull();
  });

  it('retains a native replacement made before automatic mocking', async () => {
    const mock = MockComponent(ChildComponent);
    TestBed.overrideComponent(HostComponent, {
      remove: { imports: [ChildComponent] },
      add: { imports: [mock] },
    });
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);

    expect(child.providerTokens).toContain(mock);
    expect(child.injector.get(mock, null)).toBe(
      child.componentInstance,
    );
    expect(child.componentInstance.value).toBe('bound');
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(ChildComponent.constructed).toBe(0);
  });

  it('retains explicit identity across repeated mixed configurations', async () => {
    const mock = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    });
    await TestBed.configureTestingModule({
      imports: [HostComponent, mock],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);

    expect(child.providerTokens).toContain(mock);
    expect(child.injector.get(mock, null)).toBe(
      child.componentInstance,
    );
    expect(child.componentInstance.value).toBe('bound');
    expect(ngMocks.findAll(fixture, ChildComponent).length).toBe(1);
    expect(ChildComponent.constructed).toBe(0);
  });
  it('retains the latest supplied mock across two configurations', async () => {
    const first = MockComponent(ChildComponent);
    TestBed.configureTestingModule({
      imports: [HostComponent, first],
    });
    ngMocks.globalWipe(ChildComponent);
    const second = MockComponent(ChildComponent);
    expect(second).not.toBe(first);
    await TestBed.configureTestingModule({
      imports: [HostComponent, second],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const child = ngMocks.find(fixture, ChildComponent);
    expect(child.providerTokens).toContain(second);
    expect(child.injector.get(second, null)).toBe(
      child.componentInstance,
    );
    expect(ChildComponent.constructed).toBe(0);
  });
});
