import {
  Component,
  Directive,
  Input,
  input,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

let transforms = 0;

@Directive({ standalone: true })
class Host implements OnChanges {
  public readonly changes: unknown[] = [];

  public readonly source = input(7, {
    transform: (value: string) => {
      transforms += 1;
      return Number(value) * 2;
    },
  });

  public ngOnChanges(changes: SimpleChanges): void {
    this.changes.push(changes['source'].currentValue);
  }
}

@Component({
  selector: 'mixed-host-input',
  standalone: true,
  template: '',
  hostDirectives: [{ directive: Host, inputs: ['source: shared'] }],
})
class Mixed {
  @Input() public shared: string | null = 'local';
}

@Directive({ selector: '[shared]', standalone: true })
class MatchingDirective {
  @Input() public shared: string | null = null;
}

@Directive({ standalone: true })
class Primary {
  public readonly first = input('first');
}

@Directive({ standalone: true })
class Other {
  public readonly other = input('other');
}

@Component({
  selector: 'paired-host-inputs',
  standalone: true,
  template: '',
  hostDirectives: [
    { directive: Primary, inputs: ['first: shared'] },
    { directive: Other, inputs: ['other: shared'] },
  ],
})
class Pair {}

@Component({
  selector: 'shared-signal-input',
  standalone: true,
  template: '',
  hostDirectives: [{ directive: Host, inputs: ['source: shared'] }],
})
class Owner {
  public readonly adjacent = input('6', {
    transform: (value: string) => 'updated-' + value,
  });
  public readonly shared = input('6');
}

@Directive({ standalone: true })
class BaseInput {
  public readonly baseValue = input('base', { alias: 'shared' });
}

@Component({
  selector: 'inherited-signal-input',
  standalone: true,
  template: '',
})
class ChildInput extends BaseInput {
  public readonly value = input('child', { alias: 'shared' });
}

describe('mock-render-metadata:shared-inputs', () => {
  // The root TypeScript runner does not compile signal inputs.
  const definition = (
    Host as typeof Host & {
      ɵdir?: { inputs?: { source?: unknown } };
    }
  ).ɵdir;
  if (!definition?.inputs?.source) {
    it('needs compiled signal inputs', () => {
      expect(definition?.inputs?.source).toBeFalsy();
    });

    return;
  }

  beforeEach(() => {
    transforms = 0;
    TestBed.configureTestingModule({ imports: [Mixed, Pair, Owner] });
  });

  it('preserves the default when a child signal reuses the inherited alias', () => {
    TestBed.configureTestingModule({ imports: [ChildInput] });
    const fixture = MockRender(ChildInput);
    expect(fixture.point.componentInstance.baseValue()).toBe('base');
    expect(fixture.point.componentInstance.value()).toBe('child');
    fixture.componentRef.setInput('shared', 'next');
    fixture.detectChanges();
    expect(fixture.point.componentInstance.baseValue()).toBe('base');
    expect(fixture.point.componentInstance.value()).toBe('next');
  });

  it('initializes the classic input to null and preserves the host signal', () => {
    const fixture = MockRender(Mixed);
    const host = ngMocks.findInstance(fixture, Host);
    expect(fixture.componentInstance.shared).toBeNull();
    expect(fixture.point.componentInstance.shared).toBeNull();
    expect(host.source()).toBe(7);
    expect(transforms).toBe(0);
  });

  it('applies an explicit value on a classic and signal pair', () => {
    const fixture = MockRender(Mixed, { shared: '5' });
    expect(fixture.point.componentInstance.shared).toBe('5');
    expect(ngMocks.findInstance(fixture, Host).source()).toBe(10);
    expect(transforms).toBe(1);
  });

  it('passes an explicit null to the host signal in TestBed', () => {
    const fixture = TestBed.createComponent(Mixed);
    fixture.detectChanges();
    fixture.componentRef.setInput('shared', null);
    fixture.detectChanges();

    expect(fixture.componentInstance.shared).toBeNull();
    expect(fixture.debugElement.injector.get(Host).source()).toBe(0);
    expect(transforms).toBe(1);
  });

  it('forwards an explicit null after initializing the classic input to null', () => {
    const fixture = MockRender(Mixed);
    expect(fixture.point.componentInstance.shared).toBeNull();
    fixture.componentRef.setInput('shared', null);
    fixture.detectChanges();

    expect(fixture.point.componentInstance.shared).toBeNull();
    expect(ngMocks.findInstance(fixture, Host).source()).toBe(0);
    expect(transforms).toBe(1);
  });

  it('passes the public binding to another directive selected by the input', () => {
    TestBed.configureTestingModule({ imports: [MatchingDirective] });
    const fixture = MockRender(Owner);
    const matching = ngMocks.findInstance(fixture, MatchingDirective);
    expect(matching.shared).toBe('6');
    expect(ngMocks.findInstance(fixture, Host).source()).toBe(7);
    expect(transforms).toBe(0);

    fixture.componentRef.setInput('shared', '6');
    fixture.detectChanges();
    expect(matching.shared).toBe('6');
    expect(ngMocks.findInstance(fixture, Host).source()).toBe(12);
    expect(transforms).toBe(1);
  });

  it('writes the owner initializer to both signals in TestBed', () => {
    const fixture = TestBed.createComponent(Owner);
    fixture.detectChanges();
    fixture.componentRef.setInput('shared', '6');
    fixture.detectChanges();

    expect(fixture.componentInstance.shared()).toBe('6');
    expect(fixture.debugElement.injector.get(Host).source()).toBe(12);
    expect(transforms).toBe(1);
  });

  it('reads the exposed host signal when the owner getter throws', () => {
    const fixture = MockRender(Mixed, { shared: '5' });
    const host = ngMocks.findInstance(fixture, Host);
    ngMocks.stubMember(
      fixture.point.componentInstance,
      'shared',
      () => {
        throw new Error('unreadable');
      },
      'get',
    );

    expect(host.source()).toBe(10);
    expect(
      ngMocks.input<number>(fixture.point, 'shared', undefined),
    ).toBe(10);
  });

  it('applies a getter equal to the initial value to both signals', () => {
    const fixture = MockRender(Owner);
    const host = ngMocks.findInstance(fixture, Host);
    expect(host.changes).toEqual([7]);

    ngMocks.stubMember(
      fixture.componentInstance,
      'shared',
      () => '6',
      'get',
    );
    fixture.detectChanges();

    expect(fixture.point.componentInstance.shared()).toBe('6');
    expect(host.source()).toBe(12);
    expect(host.changes).toEqual([7, 12]);
    expect(transforms).toBe(1);
  });

  it('applies a stub equal to the initial value to both signals', () => {
    const fixture = MockRender(Owner);
    const host = ngMocks.findInstance(fixture, Host);
    expect(host.changes).toEqual([7]);

    // The host still needs its first explicit write and transform.
    ngMocks.stubMember(fixture.componentInstance, 'shared', '6');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.shared()).toBe('6');
    expect(host.source()).toBe(12);
    expect(host.changes).toEqual([7, 12]);
    expect(transforms).toBe(1);
  });

  it('writes the owner initializer to both signals in MockRender', () => {
    const fixture = MockRender(Owner);
    const host = ngMocks.findInstance(fixture, Host);
    // The host sees its own initial value in ngOnChanges.
    expect(host.changes).toEqual([7]);
    fixture.componentRef.setInput('shared', '6');
    fixture.detectChanges();

    expect(fixture.point.componentInstance.shared()).toBe('6');
    expect(host.source()).toBe(12);
    expect(host.changes).toEqual([7, 12]);
    expect(transforms).toBe(1);
  });

  it('applies the owner initializer when explicitly bound at render', () => {
    const fixture = MockRender(Owner, { shared: '6' });
    expect(fixture.point.componentInstance.shared()).toBe('6');
    expect(ngMocks.findInstance(fixture, Host).source()).toBe(12);
    expect(transforms).toBe(1);
  });

  it('updates only the selected binding when two inputs have the same default', () => {
    const fixture = MockRender(Owner);
    const target = fixture.point.componentInstance;
    expect(target.adjacent()).toBe('6');

    fixture.componentRef.setInput('shared', '6');
    fixture.detectChanges();
    expect(ngMocks.findInstance(fixture, Host).source()).toBe(12);
    expect(target.adjacent()).toBe('6');

    fixture.componentRef.setInput('adjacent', '6');
    fixture.detectChanges();
    expect(target.adjacent()).toBe('updated-6');
    expect(transforms).toBe(1);
  });

  it('forwards the first host default to the second host in TestBed', () => {
    const fixture = TestBed.createComponent(Pair);
    fixture.detectChanges();
    fixture.componentRef.setInput('shared', 'first');
    fixture.detectChanges();
    expect(fixture.debugElement.injector.get(Primary).first()).toBe(
      'first',
    );
    expect(fixture.debugElement.injector.get(Other).other()).toBe(
      'first',
    );
  });

  it('forwards the first host default to the second host on an explicit write', () => {
    const fixture = MockRender(Pair);
    fixture.componentRef.setInput('shared', 'first');
    fixture.detectChanges();
    expect(ngMocks.findInstance(fixture, Primary).first()).toBe(
      'first',
    );
    expect(ngMocks.findInstance(fixture, Other).other()).toBe(
      'first',
    );
  });
});
