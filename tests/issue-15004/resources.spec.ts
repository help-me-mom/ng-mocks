import { ResourceLoader } from '@angular/compiler';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

let constructions = 0;

@Component({
  selector: 'native-issue-15004',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'native',
})
class NativeComponent {
  public constructor() {
    constructions += 1;
  }
}

@Component({
  selector: 'target-issue-15004',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'target',
})
class TargetComponent {
  public constructor() {
    constructions += 1;
  }
}

@Component({
  selector: 'success-issue-15004',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'compiled successfully',
})
class SuccessComponent {}

@Component({
  selector: 'recovery-issue-15004',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'recovered',
})
class RecoveryComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15004
// Angular 9-16 Ivy TestBed has a separate resource queue; test.spec.ts covers those versions.
describe('issue-15004:resources', () => {
  ngMocks.throwOnConsole();

  beforeEach(() => {
    constructions = 0;
  });

  it('creates a factory for an inline component while another template is pending', async () => {
    const templateUrl = 'pending-inline-issue-15004.html';
    class PendingComponent {}
    Component({
      selector: 'pending-inline-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(PendingComponent);
    const requests: string[] = [];
    TestBed.configureTestingModule({
      declarations: [PendingComponent, TargetComponent],
    });
    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: {
            get: (url: string): Promise<string> => {
              requests.push(url);
              return Promise.resolve('loaded');
            },
          },
        },
      ],
    });

    const render = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
    });
    // View Engine must compile the wrapper with the external template.
    render.configureTestBed();
    expect(requests.length).toBe(0);
    await TestBed.compileComponents();

    expect(requests.length).toBe(1);
    expect(requests[0]).toContain(templateUrl);
    expect(ngMocks.formatText(render())).toBe('target');
    expect(constructions).toBe(1);
  });

  it('creates a factory for a mock while an unrelated template is pending', async () => {
    const templateUrl = 'pending-factory-issue-15004.html';
    class PendingComponent {}
    Component({
      selector: 'pending-factory-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(PendingComponent);
    const requests: string[] = [];
    TestBed.configureTestingModule({
      declarations: [
        PendingComponent,
        MockComponent(TargetComponent),
      ],
    });
    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: {
            get: (url: string): Promise<string> => {
              requests.push(url);
              return Promise.resolve('loaded');
            },
          },
        },
      ],
    });

    const render = MockRenderFactory(TargetComponent, [], {
      configureTestBed: false,
    });
    render.configureTestBed();
    expect(requests.length).toBe(0);
    await TestBed.compileComponents();

    expect(requests.length).toBe(1);
    expect(requests[0]).toContain(templateUrl);
    expect(render().point.nativeElement.tagName).toBe(
      'TARGET-ISSUE-15004',
    );
    expect(constructions).toBe(0);
  });

  it('creates a mock before Angular loads the original template', async () => {
    const templateUrl = 'pending-mock-issue-15004.html';
    class PendingMockComponent {}
    Component({
      selector: 'pending-mock-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(PendingMockComponent);
    const requests: string[] = [];
    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: {
            get: (url: string): Promise<string> => {
              requests.push(url);
              return Promise.resolve('original');
            },
          },
        },
      ],
    });

    const mock = MockComponent(PendingMockComponent);
    TestBed.configureTestingModule({ declarations: [mock] });
    expect(requests.length).toBe(0);
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(mock);
    fixture.detectChanges();

    expect(
      fixture.componentInstance instanceof PendingMockComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('lets Angular fetch an external template before inspecting the component definition', async () => {
    // Keep the URL out of Angular 5's build-time resource transform.
    const templateUrl = 'pending-issue-15004.html';
    class PendingComponent {}
    Component({
      selector: 'pending-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(PendingComponent);
    const requests: string[] = [];
    TestBed.configureTestingModule({
      declarations: [PendingComponent],
    });
    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: {
            get: (url: string): Promise<string> => {
              requests.push(url);
              return Promise.resolve('loaded');
            },
          },
        },
      ],
    });

    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(PendingComponent);
    fixture.detectChanges();

    expect(requests.length).toBe(1);
    expect(requests[0]).toContain(templateUrl);
    expect(ngMocks.formatText(fixture)).toBe('loaded');
  });

  it('resolves external styles on a component with an inline template', async () => {
    const styleUrls = ['styled-issue-15004.css'];
    class StyledComponent {}
    Component({
      selector: 'styled-issue-15004',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: 'styled',
      styleUrls,
    })(StyledComponent);
    const requests: string[] = [];
    TestBed.configureTestingModule({
      declarations: [StyledComponent],
    });
    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: {
            get: (url: string): Promise<string> => {
              requests.push(url);
              return Promise.resolve(':host { display: block }');
            },
          },
        },
      ],
    });

    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(StyledComponent);
    fixture.detectChanges();

    expect(requests.length).toBe(1);
    expect(requests[0]).toContain('styled-issue-15004.css');
    expect(ngMocks.formatText(fixture)).toBe('styled');
  });

  describe('rejected compilation', () => {
    ngMocks.ignoreOnConsole('error');

    it('preserves the native asynchronous compilation rejection', async () => {
      const failure = new Error('issue-15004 native stylesheet');
      // Runtime URLs prevent Angular 5's resource transform from requiring a stylesheet file.
      const styleUrls = ['native-issue-15004.css'];
      const requests: string[] = [];
      TestBed.configureTestingModule({
        declarations: [NativeComponent],
      });
      // Queue resource metadata after configuration, before Angular starts compilation.
      Component({
        selector: 'native-issue-15004',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        template: 'native',
        styleUrls,
      })(NativeComponent);
      TestBed.overrideComponent(NativeComponent, {
        set: { styleUrls },
      });
      TestBed.configureCompiler({
        providers: [
          {
            provide: ResourceLoader,
            useValue: {
              get: (url: string): Promise<string> => {
                requests.push(url);
                return Promise.reject(failure);
              },
            },
          },
        ],
      });

      let rejected = false;
      try {
        await TestBed.compileComponents();
      } catch (error) {
        rejected = true;
        expect(error === failure).toBe(true);
      }

      expect(rejected).toBe(true);
      expect(requests.length).toBe(1);
      expect(requests[0]).toContain('native-issue-15004.css');
      expect(constructions).toBe(0);
      const consoleError = ngMocks.stub<
        {
          calls?: { allArgs(): Error[][] };
          mock?: { calls: Error[][] };
        },
        typeof console
      >(console, 'error');
      const loggedErrors = consoleError.calls
        ? consoleError.calls.allArgs()
        : consoleError.mock!.calls;
      for (const args of loggedErrors) {
        expect(args).toEqual([failure]);
      }
    });

    it('rejects the builder and allows a fresh compilation after resetting TestBed', async () => {
      const failure = new Error('issue-15004 builder stylesheet');
      const styleUrls = ['builder-issue-15004.css'];
      const requests: string[] = [];
      const builder = MockBuilder()
        .keep(TargetComponent)
        .beforeCompileComponents(testBed => {
          testBed.configureCompiler({
            providers: [
              {
                provide: ResourceLoader,
                useValue: {
                  get: (url: string): Promise<string> => {
                    requests.push(url);
                    return Promise.reject(failure);
                  },
                },
              },
            ],
          });
          // Applying the decorator queues the resource; the override updates TestBed metadata.
          Component({
            selector: 'target-issue-15004',
            ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
            template: 'target',
            styleUrls,
          })(TargetComponent);
          testBed.overrideComponent(TargetComponent, {
            set: { styleUrls },
          });
        });

      let rejected = false;
      try {
        // Angular's rejected compilation must settle the builder's outer promise too.
        await builder;
      } catch (error) {
        rejected = true;
        expect(error === failure).toBe(true);
      }

      expect(rejected).toBe(true);
      expect(requests.length).toBe(1);
      expect(requests[0]).toContain('builder-issue-15004.css');
      expect(constructions).toBe(0);
      const consoleError = ngMocks.stub<
        {
          calls?: { allArgs(): Error[][] };
          mock?: { calls: Error[][] };
        },
        typeof console
      >(console, 'error');
      const loggedErrors = consoleError.calls
        ? consoleError.calls.allArgs()
        : consoleError.mock!.calls;
      for (const args of loggedErrors) {
        expect(args).toEqual([failure]);
      }

      const errorCount = loggedErrors.length;
      TestBed.resetTestingModule();
      await MockBuilder().keep(RecoveryComponent);
      const fixture = MockRender(RecoveryComponent);
      expect(fixture.nativeElement.innerHTML).toContain('recovered');
      expect(console.error).toHaveBeenCalledTimes(errorCount);
    });
  });

  it('configures synchronously and resolves after loading a resource', async () => {
    const events: string[] = [];
    const styleUrls = ['success-issue-15004.css'];
    const requests: string[] = [];
    let configuredTestBed: object | undefined;
    const builder = MockBuilder()
      .keep(SuccessComponent)
      .beforeCompileComponents(testBed => {
        configuredTestBed = testBed;
        events.push('hook');
        testBed.configureCompiler({
          providers: [
            {
              provide: ResourceLoader,
              useValue: {
                get: (url: string): Promise<string> => {
                  events.push('load');
                  requests.push(url);
                  return Promise.resolve(':host { display: block; }');
                },
              },
            },
          ],
        });
        Component({
          selector: 'success-issue-15004',
          ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
          template: 'compiled successfully',
          styleUrls,
        })(SuccessComponent);
        testBed.overrideComponent(SuccessComponent, {
          set: { styleUrls },
        });
      });

    const pending = builder.then();
    expect(events[0]).toBe('hook');
    const result = await pending;

    expect(result.testBed === configuredTestBed).toBe(true);
    expect(events).toEqual(['hook', 'load']);
    expect(requests.length).toBe(1);
    expect(requests[0]).toContain('success-issue-15004.css');
    const fixture = TestBed.createComponent(SuccessComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.innerHTML).toContain(
      'compiled successfully',
    );
  });
});
