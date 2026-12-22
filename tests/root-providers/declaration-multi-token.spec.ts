import {
  Component,
  Directive,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockInstance,
  MockRender,
  ngMocks,
} from 'ng-mocks';

const PLUGINS = new InjectionToken<string[]>('plugins');

@Injectable()
class OptionalConsumer {
  public readonly plugins = inject(PLUGINS, { optional: true });
}

@Injectable()
class RequiredConsumer {
  public readonly plugins = inject(PLUGINS);
}

@NgModule({
  providers: [
    OptionalConsumer,
    RequiredConsumer,
    { provide: PLUGINS, useValue: 'real', multi: true },
  ],
})
class PluginModule {}

/**
 * Strict builds can discover a dependency only when a kept declaration requests it.
 * A component, directive and pipe must each receive the multi token from their mocked import.
 */
describe('MockBuilder:declaration multi token', () => {
  MockInstance.scope();

  it('supplies a classic component with the multi mock and its real root service', async () => {
    let rootCalls = 0;

    @Injectable({ providedIn: 'root' })
    class RootService {
      public constructor() {
        rootCalls += 1;
      }
    }

    @Component({
      selector: 'classic-plugin-consumer',
      standalone: false,
      template: '',
    })
    class Host {
      public readonly plugins = inject(PLUGINS);
      public readonly service = inject(RootService);
    }

    @NgModule({
      imports: [PluginModule],
      declarations: [Host],
      exports: [Host],
    })
    class ComponentModule {}

    // Strict mode keeps root dependencies discovered only through field injection.
    await MockBuilder(Host, ComponentModule);
    const target = TestBed.createComponent(Host).componentInstance;
    expect(target.plugins).toEqual([]);
    expect(isMockOf(target.service, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });

  it('supplies a kept directive with its module multi token', async () => {
    @Directive({ selector: '[pluginConsumer]', standalone: false })
    class PluginDirective {
      public readonly plugins = inject(PLUGINS);
    }

    @NgModule({
      imports: [PluginModule],
      declarations: [PluginDirective],
      exports: [PluginDirective],
    })
    class DirectiveModule {}

    await MockBuilder(PluginDirective, DirectiveModule);
    const fixture = MockRender('<div pluginConsumer></div>');
    expect(
      ngMocks.findInstance(fixture, PluginDirective).plugins,
    ).toEqual([]);
  });

  it('supplies a kept pipe with the customized module multi token', async () => {
    @Pipe({ name: 'pluginNames', standalone: false })
    class PluginPipe implements PipeTransform {
      public readonly plugins = inject(PLUGINS);

      public transform(prefix: string): string {
        return prefix + this.plugins.join(', ');
      }
    }

    @NgModule({
      imports: [PluginModule],
      declarations: [PluginPipe],
      exports: [PluginPipe],
    })
    class PipeModule {}

    await MockBuilder(PluginPipe, PipeModule);
    MockInstance(PLUGINS, () => ['mock']);
    const fixture = MockRender('{{ "using " | pluginNames }}');
    expect(ngMocks.formatText(fixture)).toBe('using mock');
  });
});
