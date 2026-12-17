import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  Injectable,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockInstance,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public constructor() {
    throw new Error('real constructor');
  }

  public echo(): string {
    throw new Error('real method');
  }
}

@Component({
  selector: 'target-14924',
  template: '',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ServiceToComponent extends TargetService {
  @Input() public plain = '';

  @Input('value')
  public get accessor(): string {
    throw new Error('real component getter');
  }

  public set accessor(value: string) {
    throw new Error(`real component setter: ${value}`);
  }
}

@Directive({
  selector: '[target14924]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ServiceToDirective extends TargetService {
  @Input() public plain = '';

  @Input('value')
  public get accessor(): string {
    throw new Error('real directive getter');
  }

  public set accessor(value: string) {
    throw new Error(`real directive setter: ${value}`);
  }
}

@Component({
  selector: 'host-14924',
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <target-14924 [value]="left" [plain]="left"></target-14924>
    <target-14924 [value]="right" [plain]="right"></target-14924>
    <span target14924 [value]="left" [plain]="left"></span>
    <span target14924 [value]="right" [plain]="right"></span>
  `,
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class HostComponent {
  public left = 'A';
  public right = 'B';
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924', () => {
  it('retrieves an explicit method stub after replaying it on the rendered directives', async () => {
    await MockBuilder(HostComponent)
      .mock(ServiceToComponent)
      .mock(ServiceToDirective);
    const render = MockRenderFactory(HostComponent);
    render.configureTestBed();
    const seed = ngMocks.findInstance(ServiceToDirective);
    const echo = () => 'configured';
    ngMocks.stubMember(seed, 'echo', echo);

    const fixture = render();
    // Query only rendered directives. The injector also holds the seed instance.
    const instances = ngMocks
      .findAll(fixture, ServiceToDirective)
      .map(node => ngMocks.get(node, ServiceToDirective));
    expect(instances.length).toBe(2);
    expect(ngMocks.stub(instances[0], 'echo')).toBe(echo);
    expect(instances[0].echo()).toBe('configured');
    expect(instances[1].echo).toBe(echo);
  });

  it('carries an injected stub through MockRenderFactory', async () => {
    await MockBuilder(HostComponent)
      .mock(ServiceToComponent)
      .mock(ServiceToDirective);
    const factory = MockRenderFactory(HostComponent);
    factory.configureTestBed();
    const seed = ngMocks.findInstance(ServiceToDirective);
    const echo = () => 'configured';
    ngMocks.stub(seed, { echo });

    const fixture = factory();
    const instances = ngMocks
      .findAll(fixture, ServiceToDirective)
      .map(node => ngMocks.get(node, ServiceToDirective));
    expect(instances.length).toBe(2);
    expect(instances[0]).not.toBe(seed);
    expect(instances[0].echo).toBe(echo);
    expect(instances[1].echo).toBe(echo);
    expect(instances[0].accessor).toBe('A');
    expect(instances[1].accessor).toBe('B');
  });

  it('keeps a MockBuilder method when MockInstance sets a local getter', async () => {
    const echo = () => 'configured';
    await MockBuilder(HostComponent)
      .mock(ServiceToComponent)
      .mock(ServiceToDirective, { echo });

    MockInstance.remember();
    try {
      MockInstance(ServiceToDirective, instance => {
        ngMocks.stubMember(
          instance,
          'accessor',
          () => instance.plain,
          'get',
        );
      });
      const seed = ngMocks.findInstance(ServiceToDirective);
      expect(seed.echo).toBe(echo);

      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, ServiceToDirective);
      const first = ngMocks.get(nodes[0], ServiceToDirective);
      const second = ngMocks.get(nodes[1], ServiceToDirective);

      // The provider supplies the method. Each getter reads its own input.
      expect(first.echo).toBe(echo);
      expect(second.echo).toBe(echo);
      expect(first.accessor).toBe('A');
      expect(second.accessor).toBe('B');
      expect(seed.accessor).toBeUndefined();
    } finally {
      MockInstance.restore();
    }
  });

  for (const declaration of [
    ServiceToComponent,
    ServiceToDirective,
  ]) {
    describe(declaration.name, () => {
      beforeEach(() =>
        MockBuilder(HostComponent)
          .mock(ServiceToComponent)
          .mock(ServiceToDirective),
      );

      describe('MockInstance callbacks', () => {
        MockInstance.scope();

        it('reads the input of each rendered instance', () => {
          MockInstance(declaration, instance => ({
            echo: () => instance.plain,
          }));
          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(nodes.length).toBe(2);
          expect(ngMocks.get(nodes[0], declaration).echo()).toBe('A');
          expect(ngMocks.get(nodes[1], declaration).echo()).toBe('B');
        });

        it('keeps callbacks local after injecting the declaration', () => {
          MockInstance(declaration, instance => ({
            echo: () => instance.plain,
          }));
          const seed = ngMocks.findInstance(declaration);

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(nodes.length).toBe(2);
          expect(ngMocks.get(nodes[0], declaration).echo()).toBe('A');
          expect(ngMocks.get(nodes[1], declaration).echo()).toBe('B');
          expect(seed.plain).toBeUndefined();
        });

        it('applies callbacks registered after injection', () => {
          const seed = ngMocks.findInstance(declaration);
          MockInstance(declaration, instance => ({
            echo: () => instance.plain,
          }));

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(ngMocks.get(nodes[0], declaration).echo()).toBe('A');
          expect(ngMocks.get(nodes[1], declaration).echo()).toBe('B');
          expect(seed.echo()).toBeUndefined();
        });

        it('does not restore a callback cleared after injection', () => {
          MockInstance(declaration, 'echo', () => 'original');
          MockInstance(declaration, instance => {
            Object.assign(instance, { read: () => instance.plain });
          });
          const seed = ngMocks.findInstance(declaration);
          expect(seed.echo()).toBe('original');
          expect('read' in seed).toBe(true);
          MockInstance(declaration);

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(
            ngMocks.get(nodes[0], declaration).echo(),
          ).toBeUndefined();
          expect(
            ngMocks.get(nodes[1], declaration).echo(),
          ).toBeUndefined();
          expect('read' in ngMocks.get(nodes[0], declaration)).toBe(
            false,
          );
          expect('read' in ngMocks.get(nodes[1], declaration)).toBe(
            false,
          );
        });

        it('keeps an explicit spy registered after injection', () => {
          const seed = ngMocks.findInstance(declaration);
          const echo = ngMocks.stub<() => string>(
            { echo: () => 'real' },
            'echo',
          );
          MockInstance(declaration, 'echo', echo);

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(seed.echo).not.toBe(echo);
          expect(ngMocks.get(nodes[0], declaration).echo).toBe(echo);
          expect(ngMocks.get(nodes[1], declaration).echo).toBe(echo);
        });

        it('keeps direct assignments local without repeating the initializer', () => {
          let calls = 0;
          MockInstance(declaration, instance => {
            calls += 1;
            instance.echo = () => instance.plain;
            Object.assign(instance, { read: () => instance.plain });
          });
          const seed = ngMocks.findInstance(declaration);

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(calls).toBe(3);
          expect(ngMocks.get(nodes[0], declaration).echo()).toBe('A');
          expect(ngMocks.get(nodes[1], declaration).echo()).toBe('B');
          // The callback can add a member that has no prototype declaration.
          const second = ngMocks.get(nodes[1], declaration);
          expect(
            (second as typeof second & { read(): string }).read(),
          ).toBe('B');
          expect(seed.plain).toBeUndefined();
        });

        it('replays a spy that replaces the initialized method', () => {
          MockInstance(declaration, instance => ({
            echo: () => instance.plain,
          }));
          const seed = ngMocks.findInstance(declaration);
          const echo = ngMocks.stub({ echo: () => 'real' }, 'echo');
          ngMocks.stubMember(seed, 'echo', echo);

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          const first = ngMocks.get(nodes[0], declaration);
          expect(first.echo).toBe(echo);
          expect(ngMocks.get(nodes[1], declaration).echo).toBe(echo);
          expect(first.echo()).toBeUndefined();
        });

        it('keeps a shared getter and a spy configured in place', () => {
          const get = () => 'shared';
          MockInstance(declaration, 'accessor', get, 'get');
          ngMocks.autoSpy(() => {
            const config = { result: '' };
            return Object.assign(() => config.result, { config });
          });
          try {
            const seed = ngMocks.findInstance(declaration);
            // Changing the spy configuration preserves the method reference.
            const echo = ngMocks.stub<{ config: { result: string } }>(
              seed,
              'echo',
            );
            echo.config.result = 'configured';

            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);
            const first = ngMocks.get(nodes[0], declaration);
            const second = ngMocks.get(nodes[1], declaration);

            expect(first.echo).toBe(seed.echo);
            expect(second.echo).toBe(seed.echo);
            expect(first.echo()).toBe('configured');
            expect(ngMocks.stub(first, 'accessor', 'get')).toBe(get);
            expect(ngMocks.stub(second, 'accessor', 'get')).toBe(get);
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('keeps an existing spy configured by the local initializer', () => {
          ngMocks.autoSpy(() => {
            const config = { read: () => '' };
            return Object.assign(() => config.read(), { config });
          });
          try {
            MockInstance(declaration, instance => {
              const echo = ngMocks.stub<{
                config: { read: () => string };
              }>(instance, 'echo');
              echo.config.read = () => instance.plain;
            });
            const seed = ngMocks.findInstance(declaration);
            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);

            expect(ngMocks.get(nodes[0], declaration).echo()).toBe(
              'A',
            );
            expect(ngMocks.get(nodes[1], declaration).echo()).toBe(
              'B',
            );
            expect(seed.echo()).toBeUndefined();
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('keeps an implementation assigned directly to each local spy', () => {
          ngMocks.autoSpy(() => {
            const config: { read?: () => string } = {};
            return Object.assign(() => config.read && config.read(), {
              config,
            });
          });
          try {
            MockInstance(declaration, instance => {
              const echo = instance.echo as typeof instance.echo & {
                config: { read: () => string };
              };
              echo.config.read = () => instance.plain;
            });
            const seed = ngMocks.findInstance(declaration);
            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);

            expect(ngMocks.get(nodes[0], declaration).echo()).toBe(
              'A',
            );
            expect(ngMocks.get(nodes[1], declaration).echo()).toBe(
              'B',
            );
            expect(seed.echo()).toBeUndefined();
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('tracks a configuration field on the local spy itself', () => {
          ngMocks.autoSpy(() => {
            const spy = Object.assign((): string => spy.read(), {
              read: () => '',
            });
            return spy;
          });
          try {
            MockInstance(declaration, instance => {
              Object.assign(instance.echo, {
                read: () => instance.plain,
              });
            });
            const seed = ngMocks.findInstance(declaration);
            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);

            expect(ngMocks.get(nodes[0], declaration).echo()).toBe(
              'A',
            );
            expect(ngMocks.get(nodes[1], declaration).echo()).toBe(
              'B',
            );
            expect(seed.echo()).toBeUndefined();
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('keeps the getter spy configured on the injected mock', () => {
          ngMocks.autoSpy(() => {
            const config = { result: 'initial' };
            return Object.assign(() => config.result, { config });
          });
          try {
            MockInstance(declaration, instance => {
              const get = ngMocks.stub<() => string>(
                { read: () => '' },
                'read',
              );
              ngMocks.stubMember(instance, 'accessor', get, 'get');
            });
            const seed = ngMocks.findInstance(declaration);
            const get = ngMocks.stub<{ config: { result: string } }>(
              seed,
              'accessor',
              'get',
            );
            get.config.result = 'configured';
            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);

            expect(ngMocks.get(nodes[0], declaration).accessor).toBe(
              'configured',
            );
            expect(ngMocks.get(nodes[1], declaration).accessor).toBe(
              'configured',
            );
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('keeps a new spy that closes over each local instance', () => {
          MockInstance(declaration, instance => ({
            echo: Object.assign(() => instance.plain, {
              _isMockFunction: true,
              getMockImplementation: () => instance.echo,
            }),
          }));
          const seed = ngMocks.findInstance(declaration);
          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(ngMocks.get(nodes[0], declaration).echo()).toBe('A');
          expect(ngMocks.get(nodes[1], declaration).echo()).toBe('B');
          expect(seed.echo()).toBeUndefined();
        });

        it('preserves chained one-time overrides on an initialized auto-spy', () => {
          type Echo = {
            mockImplementationOnce(
              implementation: () => string,
            ): Echo;
          };
          ngMocks.autoSpy(() => {
            const queue: Array<() => string> = [];
            const fallback = () => 'default';
            return Object.assign(
              () => (queue.shift() || fallback)(),
              {
                _isMockFunction: true,
                getMockImplementation: () => fallback,
                mockImplementationOnce(
                  this: Echo,
                  implementation: () => string,
                ) {
                  queue.push(implementation);
                  return this;
                },
              },
            );
          });
          try {
            MockInstance(declaration, instance => {
              ngMocks
                .stub<Echo>(instance, 'echo')
                .mockImplementationOnce(() => 'first');
            });
            const seed = ngMocks.findInstance(declaration);
            const echo = ngMocks.stub<Echo>(seed, 'echo');
            expect(
              echo
                .mockImplementationOnce(() => 'second')
                .mockImplementationOnce(() => 'third'),
            ).toBe(echo);

            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);
            const first = ngMocks.get(nodes[0], declaration);
            const second = ngMocks.get(nodes[1], declaration);

            expect(first.echo).toBe(seed.echo);
            expect(second.echo).toBe(seed.echo);
            expect(first.echo()).toBe('first');
            expect(second.echo()).toBe('second');
            expect(first.echo()).toBe('third');
            expect(second.echo()).toBe('default');
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('restores local spies after nested temporary implementations', async () => {
          type Echo = {
            withImplementation<T>(
              value: () => string,
              callback: () => T,
            ): T;
          };
          MockInstance(declaration, instance => {
            let read = () => instance.plain;
            return {
              echo: Object.assign(() => read(), {
                _isMockFunction: true,
                withImplementation: <T>(
                  value: () => string,
                  callback: () => T,
                ) => {
                  const previous = read;
                  read = value;
                  const result = callback();
                  read = previous;
                  return result;
                },
              }),
            };
          });
          const seed = ngMocks.findInstance(declaration);
          const echo = ngMocks.stub<Echo>(seed, 'echo');
          await echo.withImplementation(
            () => 'outer',
            async () => {
              echo.withImplementation(
                () => 'inner',
                () => {
                  const fixture =
                    TestBed.createComponent(HostComponent);
                  fixture.detectChanges();
                  const local = ngMocks.get(
                    ngMocks.find(fixture, declaration),
                    declaration,
                  );
                  expect(local.echo()).toBe('inner');
                },
              );
              const fixture = TestBed.createComponent(HostComponent);
              fixture.detectChanges();
              const local = ngMocks.get(
                ngMocks.find(fixture, declaration),
                declaration,
              );
              expect(local.echo()).toBe('outer');
            },
          );

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const local = ngMocks.get(
            ngMocks.find(fixture, declaration),
            declaration,
          );
          expect(local.echo()).toBe('A');
        });

        it('keeps an initialized spy configured after injection', () => {
          ngMocks.autoSpy(() => {
            const config = { result: '' };
            return Object.assign(() => config.result, { config });
          });
          try {
            MockInstance(declaration, () => ({
              echo: ngMocks.stub<() => string>(
                { echo: () => '' },
                'echo',
              ),
            }));
            const seed = ngMocks.findInstance(declaration);
            const echo = ngMocks.stub<{ config: { result: string } }>(
              seed,
              'echo',
            );
            echo.config.result = 'configured';
            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);

            expect(ngMocks.get(nodes[0], declaration).echo).toBe(
              seed.echo,
            );
            expect(ngMocks.get(nodes[1], declaration).echo()).toBe(
              'configured',
            );
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('keeps a spy configured directly on the injected instance', () => {
          ngMocks.autoSpy(() => {
            const config = { result: '' };
            return Object.assign(() => config.result, { config });
          });
          try {
            MockInstance(declaration, () => ({
              echo: ngMocks.stub<() => string>(
                { echo: () => '' },
                'echo',
              ),
            }));
            const seed = ngMocks.findInstance(declaration);
            // The caller can configure the spy without requesting it from ngMocks.stub.
            const echo = seed.echo as typeof seed.echo & {
              config: { result: string };
            };
            echo.config.result = 'configured';
            MockInstance(
              declaration,
              'accessor',
              () => 'shared',
              'get',
            );

            const fixture = TestBed.createComponent(HostComponent);
            fixture.detectChanges();
            const nodes = ngMocks.findAll(fixture, declaration);

            expect(ngMocks.get(nodes[0], declaration).echo).toBe(
              seed.echo,
            );
            expect(ngMocks.get(nodes[1], declaration).echo()).toBe(
              'configured',
            );
          } finally {
            ngMocks.autoSpy('reset');
          }
        });

        it('keeps the local getter after looking up the injected setter', () => {
          MockInstance(declaration, instance => {
            ngMocks.stubMember(
              instance,
              'accessor',
              () => instance.plain,
              'get',
            );
          });
          const seed = ngMocks.findInstance(declaration);
          const writes: string[] = [];
          const set = (value: string) => writes.push(value);
          ngMocks.stubMember(seed, 'accessor', set, 'set');
          // Looking up the setter must leave the other half of the accessor local.
          expect(ngMocks.stub(seed, 'accessor', 'set')).toBe(set);

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);

          expect(writes).toEqual(['A', 'B']);
          expect(ngMocks.get(nodes[0], declaration).accessor).toBe(
            'A',
          );
          expect(ngMocks.get(nodes[1], declaration).accessor).toBe(
            'B',
          );
          expect(seed.accessor).toBeUndefined();
        });

        it('keeps a local getter when replaying a setter on a plain input', () => {
          const seed = ngMocks.findInstance(declaration);
          // The plain input has no accessor when the mock is injected.
          MockInstance(declaration, instance => {
            ngMocks.stubMember(
              instance,
              'plain',
              () => instance.accessor,
              'get',
            );
          });
          const writes: string[] = [];
          const set = (value: string) => writes.push(value);
          ngMocks.stubMember(seed, 'plain', set, 'set');

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);
          const first = ngMocks.get(nodes[0], declaration);
          const second = ngMocks.get(nodes[1], declaration);

          expect(writes).toEqual(['A', 'B']);
          expect(ngMocks.stub(first, 'plain', 'set')).toBe(set);
          expect(first.plain).toBe('A');
          expect(second.plain).toBe('B');
          expect(seed.plain).toBeUndefined();
        });

        it('keeps a local setter when replaying a getter on a plain input', () => {
          const seed = ngMocks.findInstance(declaration);
          const writes: TargetService[] = [];
          MockInstance(declaration, instance => {
            ngMocks.stubMember(
              instance,
              'plain',
              () => writes.push(instance),
              'set',
            );
          });
          const get = () => 'configured';
          ngMocks.stubMember(seed, 'plain', get, 'get');

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);
          const first = ngMocks.get(nodes[0], declaration);
          const second = ngMocks.get(nodes[1], declaration);

          expect(first.plain).toBe('configured');
          expect(second.plain).toBe('configured');
          expect(writes.length).toBe(2);
          expect(writes[0]).toBe(first);
          expect(writes[1]).toBe(second);
        });

        it('keeps the initialized getter when replaying a setter', () => {
          MockInstance(declaration, instance => {
            ngMocks.stubMember(
              instance,
              'accessor',
              () => instance.plain,
              'get',
            );
          });
          const seed = ngMocks.findInstance(declaration);
          const writes: string[] = [];
          const set = (value: string) => writes.push(value);
          ngMocks.stubMember(seed, 'accessor', set, 'set');

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);
          const first = ngMocks.get(nodes[0], declaration);
          const second = ngMocks.get(nodes[1], declaration);

          expect(writes).toEqual(['A', 'B']);
          expect(ngMocks.stub(first, 'accessor', 'set')).toBe(set);
          expect(first.accessor).toBe('A');
          expect(second.accessor).toBe('B');
          expect(seed.accessor).toBeUndefined();
        });

        it('keeps the initialized setter when replaying a getter', () => {
          const writes: TargetService[] = [];
          MockInstance(declaration, instance => {
            ngMocks.stubMember(
              instance,
              'accessor',
              () => writes.push(instance),
              'set',
            );
          });
          const seed = ngMocks.findInstance(declaration);
          const get = () => 'configured';
          ngMocks.stubMember(seed, 'accessor', get, 'get');

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);
          const first = ngMocks.get(nodes[0], declaration);
          const second = ngMocks.get(nodes[1], declaration);

          expect(ngMocks.stub(first, 'accessor', 'get')).toBe(get);
          expect(first.accessor).toBe('configured');
          expect(writes.length).toBe(2);
          expect(writes[0]).toBe(first);
          expect(writes[1]).toBe(second);
        });
      });

      for (const injectSeed of [false, true]) {
        it(`keeps bound values independent with seed=${injectSeed}`, () => {
          const echo =
            typeof jest === 'undefined'
              ? jasmine.createSpy().and.returnValue('configured')
              : jest.fn().mockReturnValue('configured');
          const seed = injectSeed
            ? ngMocks.findInstance(declaration)
            : undefined;
          if (seed) {
            ngMocks.stub(seed, { echo });
          }

          const fixture = TestBed.createComponent(HostComponent);
          fixture.detectChanges();
          const nodes = ngMocks.findAll(fixture, declaration);
          const instances = nodes.map(node =>
            ngMocks.get(node, declaration),
          );

          expect(nodes.length).toEqual(2);
          expect(instances.length).toEqual(2);
          expect(instances[0]).not.toBe(instances[1]);
          for (const instance of instances) {
            expect(isMockOf(instance, declaration)).toEqual(true);
            if (seed) {
              expect(instance).not.toBe(seed);
              expect(instance.echo).toBe(echo);
              expect(instance.echo()).toEqual('configured');
            }
          }

          // Replaying a seed must not share its generated accessor's backing value.
          expect(instances[0].accessor).toEqual('A');
          expect(instances[1].accessor).toEqual('B');
          expect(ngMocks.input(nodes[0], 'value')).toEqual('A');
          expect(ngMocks.input(nodes[1], 'value')).toEqual('B');
          expect(instances[0].plain).toEqual('A');
          expect(instances[1].plain).toEqual('B');

          fixture.componentInstance.left = 'C';
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(instances[0].accessor).toEqual('C');
          expect(instances[1].accessor).toEqual('B');
          expect(ngMocks.input(nodes[0], 'value')).toEqual('C');
          expect(ngMocks.input(nodes[1], 'value')).toEqual('B');
          expect(instances[0].plain).toEqual('C');
          expect(instances[1].plain).toEqual('B');
          if (seed) {
            expect(seed.accessor).toBeUndefined();
            expect(seed.plain).toBeUndefined();
            expect(echo).toHaveBeenCalledTimes(2);
          }
        });
      }

      it('preserves deliberately stubbed seed accessors', () => {
        const seed = ngMocks.findInstance(declaration);
        const get =
          typeof jest === 'undefined'
            ? jasmine.createSpy().and.returnValue('configured')
            : jest.fn().mockReturnValue('configured');
        const set =
          typeof jest === 'undefined'
            ? jasmine.createSpy()
            : jest.fn();
        ngMocks.stubMember(seed, 'accessor', get, 'get');
        ngMocks.stubMember(seed, 'accessor', set, 'set');

        const fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
        const instances = ngMocks
          .findAll(fixture, declaration)
          .map(node => ngMocks.get(node, declaration));

        expect(instances.length).toEqual(2);
        expect(get).not.toHaveBeenCalled();
        expect(set).toHaveBeenCalledTimes(2);
        expect(set).toHaveBeenCalledWith('A');
        expect(set).toHaveBeenCalledWith('B');
        for (const instance of instances) {
          const descriptor = Object.getOwnPropertyDescriptor(
            instance,
            'accessor',
          );
          expect(descriptor && descriptor.get).toBe(get);
          expect(descriptor && descriptor.set).toBe(set);
          expect(instance.accessor).toEqual('configured');
        }
        expect(instances[0].plain).toEqual('A');
        expect(instances[1].plain).toEqual('B');

        fixture.componentInstance.left = 'C';
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(set).toHaveBeenCalledTimes(3);
        expect(set).toHaveBeenCalledWith('C');
        expect(instances[1].plain).toEqual('B');
      });
    });
  }
});
