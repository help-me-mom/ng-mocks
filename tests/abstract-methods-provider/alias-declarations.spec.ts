import { Component, Directive, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Injectable()
abstract class PageLogger {
  public abstract log(message: string): string;
}

@Injectable()
class FallbackLogger {
  public clear() {}
}

@Directive({
  selector: '[logPort]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PortDirective {
  public log(message: string) {
    return message;
  }

  public flush() {}
}

@Component({
  selector: 'target-logger',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [{ provide: PageLogger, useExisting: PortDirective }],
})
class TargetComponent {}

/**
 * An alias could pick a module provider even when the element supplied the token.
 * Check that an implicit alias shares the real directive instance.
 * An explicit mock must copy methods from the local or parent directive or the host component.
 */
describe('abstract-methods-provider:declaration aliases', () => {
  afterEach(() => ngMocks.globalWipe(PageLogger));

  it('keeps an implicit alias to the real directive on the same element', () => {
    TestBed.configureTestingModule({
      declarations: [PortDirective, MockComponent(TargetComponent)],
      providers: [
        { provide: PortDirective, useClass: FallbackLogger },
      ],
    });
    const node = MockRender(
      '<target-logger logPort></target-logger>',
    ).point;
    const port = node.injector.get(PortDirective);
    const alias = ngMocks.get(node, PageLogger);
    expect(alias).toBe(port);
    expect(alias.log('edit')).toBe('edit');
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
  });

  it('stops at a directive provided by the same element', () => {
    ngMocks.globalMock(PageLogger);
    TestBed.configureTestingModule({
      declarations: [PortDirective, MockComponent(TargetComponent)],
      providers: [
        { provide: PortDirective, useClass: FallbackLogger },
      ],
    });
    const node = MockRender(
      '<target-logger logPort></target-logger>',
    ).point;
    const port = node.injector.get(PortDirective);
    expect(port instanceof PortDirective).toBe(true);
    const alias = ngMocks.get(node, PageLogger);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
    expect(alias.log('edit')).toBeUndefined();
    expect(port.log('edit')).toBe('edit');
  });

  it('stops at a directive provided by a parent element', () => {
    ngMocks.globalMock(PageLogger);
    TestBed.configureTestingModule({
      declarations: [PortDirective, MockComponent(TargetComponent)],
      providers: [
        { provide: PortDirective, useClass: FallbackLogger },
      ],
    });
    MockRender('<div logPort><target-logger></target-logger></div>');
    const node = ngMocks.find(TargetComponent);
    expect(
      node.injector.get(PortDirective) instanceof PortDirective,
    ).toBe(true);
    const alias = ngMocks.get(node, PageLogger);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
  });

  it('stops at the component hosting a directive', () => {
    ngMocks.globalMock(PageLogger);
    @Component({
      selector: 'host-logger',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
    })
    class HostComponent {
      public flush() {}
    }

    @Directive({
      selector: '[target]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: PageLogger, useExisting: HostComponent },
      ],
    })
    class TargetDirective {}

    TestBed.configureTestingModule({
      declarations: [HostComponent, MockDirective(TargetDirective)],
      providers: [
        { provide: HostComponent, useClass: FallbackLogger },
      ],
    });
    const node = MockRender(
      '<host-logger target></host-logger>',
    ).point;
    expect(
      node.injector.get(HostComponent) instanceof HostComponent,
    ).toBe(true);
    const alias = ngMocks.get(node, PageLogger);
    expect('flush' in alias).toBe(true);
    expect('clear' in alias).toBe(false);
  });
});
