import {
  Component,
  Directive,
  EventEmitter,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-record-overrides',
  standalone: true,
  outputs: ['changed'],
  template: '{{ count }}',
})
class TargetComponent {
  @Input({ transform: Number }) public count = 0;
  public readonly changed = new EventEmitter<number>();
}

@Directive({
  selector: '[recordOverrides]',
  standalone: true,
  inputs: [{ name: 'value', alias: 'original', transform: Number }],
})
class TargetDirective {
  public value = 0;
}

@Directive({ standalone: true })
class HostDirective {}

@Component({
  selector: 'target-host-record-overrides',
  standalone: true,
  template: '{{ count }}',
})
class HostOwner {
  @Input({ transform: Number }) public count = 0;
}

describe('mock-render-metadata:input record overrides', () => {
  it('reuses the transformed input wrapper when a host is added before reflection', () => {
    TestBed.overrideComponent(HostOwner, {
      set: { hostDirectives: [HostDirective] },
    });
    const first = MockRenderFactory(HostOwner, ['count'], {
      configureTestBed: false,
    });
    TestBed.configureTestingModule({ imports: [HostOwner] });
    const second = MockRenderFactory(HostOwner, ['count']);

    expect(second.declaration).toBe(first.declaration);
    const fixture = second({ count: '42' });
    expect(fixture.point.componentInstance.count).toBe(42);
    expect(
      ngMocks.findInstance(fixture, HostDirective),
    ).toBeDefined();
  });

  it('reuses the wrapper for the same transformed input under an output override', () => {
    TestBed.configureTestingModule({
      imports: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: { outputs: ['changed: renamed'] },
    });
    const first = MockRenderFactory(TargetComponent, ['count'], {
      configureTestBed: false,
    });
    const second = MockRenderFactory(TargetComponent, ['count']);

    expect(second.declaration).toBe(first.declaration);
    expect(
      second({ count: '42' }).point.componentInstance.count,
    ).toBe(42);
  });

  it('removes a matching input record supplied as a different object', () => {
    TestBed.configureTestingModule({
      imports: [TargetDirective],
    }).overrideDirective(TargetDirective, {
      remove: {
        inputs: [
          { name: 'value', alias: 'original', transform: Number },
        ],
      },
    });

    const fixture = MockRender(
      '<div recordOverrides original="4"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, TargetDirective).value).toBe(0);
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
  });

  it('retains the input when the transform in the removal record differs', () => {
    TestBed.configureTestingModule({
      imports: [TargetDirective],
    }).overrideDirective(TargetDirective, {
      remove: {
        inputs: [
          { name: 'value', alias: 'original', transform: String },
        ],
      },
    });

    const fixture = MockRender(
      '<div recordOverrides original="4"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, TargetDirective).value).toBe(4);
    expect(ngMocks.input(el, 'original')).toBe(4);
  });
});
