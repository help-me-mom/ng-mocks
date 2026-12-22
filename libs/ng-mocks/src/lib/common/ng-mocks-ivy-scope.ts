import { RendererFactory2, RendererType2 } from '@angular/core';
import * as platformBrowser from '@angular/platform-browser';

import { getTestBedProviders } from './core.helpers';
import { Type } from './core.types';
import { mayHaveFormControl, observeFormDeclaration } from './ng-mocks-form-declarations';

type Resolver = (definition: object, process?: (providers: unknown[]) => unknown[]) => void;
export interface IvyScope {
  type: Type<unknown>;
  standalone?: boolean;
  dependencies?: Type<unknown>[] | (() => Type<unknown>[]);
  factory?: (...args: unknown[]) => object;
  providersResolver?: Resolver;
  viewProvidersResolver?: Resolver;
  directiveDefs?: () => IvyScope[];
  tView?: { directiveRegistry?: IvyScope[]; pipeRegistry?: IvyScope[] };
  hostDirectives?: Array<{ directive: Type<unknown> } | (() => unknown)>;
  resolveHostDirectives?: ((matches: IvyScope[]) => [IvyScope[], unknown, unknown]) | null;
  findHostDirectiveDefs?: (current: IvyScope, matches: IvyScope[], configs: unknown) => void;
}

const visitScope = (matches: IvyScope[], observe: (child: IvyScope) => void, forms = mayHaveFormControl(matches)) => {
  for (const match of matches) {
    observeFormDeclaration(match.type, match, forms);
    observe(match);
  }
};

// Use the definitions Angular actually selects, including standalone imports
// and TestBed overrides. Leave lazy directive and host lists for Angular to read.
export default (definition: IvyScope, observe: (child: IvyScope) => void, restore: Array<() => void>) => {
  const registry = definition.tView?.directiveRegistry;
  const directives = definition.directiveDefs;
  if (registry) {
    // TestBed can reuse a standalone view without asking for its directives again.
    visitScope(registry, observe);
  } else if (directives) {
    const resolve = () => {
      const matches = directives();
      visitScope(matches, observe);
      return matches;
    };
    definition.directiveDefs = resolve;
    restore.push(() => {
      // TestBed can restore the component's original scope before our reset.
      if (definition.directiveDefs === resolve) {
        definition.directiveDefs = directives;
      }
    });
  }
  const hosts = definition.resolveHostDirectives;
  if (hosts) {
    definition.resolveHostDirectives = matches => {
      const result = hosts(matches);
      visitScope(result[0], observe);
      return result;
    };
    restore.push(() => {
      definition.resolveHostDirectives = hosts;
    });
  }
  // Earlier Ivy appends the resolved hosts to an existing list.
  const append = definition.findHostDirectiveDefs;
  if (append) {
    definition.findHostDirectiveDefs = (current, matches, configs) => {
      append(current, matches, configs);
      // The host list can omit sibling directives. Check NgControl on the node at creation.
      visitScope(matches, observe, true);
    };
    restore.push(() => {
      definition.findHostDirectiveDefs = append;
    });
  }
};

// createComponent can attach directives that are absent from the component's
// template scope. Ivy calls the first available resolver for the whole node.
const observeDynamicRoot = (
  definition: IvyScope,
  observe: (child: IvyScope) => void,
  restorers: Map<object, () => void>,
) => {
  observe(definition);
  if (definition.resolveHostDirectives !== null) {
    return;
  }
  const resolve = (matches: IvyScope[]): [IvyScope[], unknown, unknown] => {
    // The component is first. A MockRender wrapper can inherit this resolver.
    for (let index = 1; index < matches.length; index += 1) {
      const match = matches[index];
      if (match.resolveHostDirectives) {
        const result = match.resolveHostDirectives(matches);
        visitScope(result[0], observe);
        return result;
      }
    }
    if (matches.length > 1) {
      visitScope(matches, observe);
    }
    return [matches, null, null];
  };
  definition.resolveHostDirectives = resolve;
  restorers.set(resolve, () => {
    definition.resolveHostDirectives = null;
  });
};

// Angular passes the selected definition to the host renderer before installing
// providers. Restore the renderer with the other observers when TestBed resets.
export const observeDynamicRoots = (observe: (child: IvyScope) => void, restorers: Map<object, () => void>) => {
  const renderer = platformBrowser.ɵDomRendererFactory2;
  /* istanbul ignore if: older platforms can omit the DOM renderer */
  if (!renderer) {
    return;
  }
  const prototype = renderer.prototype;
  // Reinitializing the test environment can replace the compiler twice.
  if (restorers.has(prototype)) {
    return;
  }
  const create: RendererFactory2['createRenderer'] = prototype.createRenderer;
  const observeRenderer = function (
    this: RendererFactory2,
    host: unknown,
    definition: (RendererType2 & IvyScope) | null,
  ) {
    // The compiler is ready during APP_INITIALIZER, before the injector is published.
    if (!host && definition && definition.type && getTestBedProviders()) {
      observeDynamicRoot(definition, observe, restorers);
    }
    return create.call(this, host, definition);
  };
  prototype.createRenderer = observeRenderer;
  restorers.set(prototype, () => {
    /* istanbul ignore else: preserve an external replacement of the renderer */
    if (prototype.createRenderer === observeRenderer) {
      prototype.createRenderer = create;
    }
  });
};
