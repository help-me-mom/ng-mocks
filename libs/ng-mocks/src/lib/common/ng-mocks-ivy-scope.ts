import { Type } from './core.types';
import { observeFormDeclaration } from './ng-mocks-form-declarations';

type Resolver = (definition: object, process?: (providers: unknown[]) => unknown[]) => void;
export interface IvyScope {
  type: Type<unknown>;
  providersResolver?: Resolver;
  viewProvidersResolver?: Resolver;
  directiveDefs?: () => IvyScope[];
  tView?: { directiveRegistry?: IvyScope[] };
  resolveHostDirectives?: (matches: IvyScope[]) => [IvyScope[], unknown, unknown];
  findHostDirectiveDefs?: (current: IvyScope, matches: IvyScope[], configs: unknown) => void;
}

// Use the definitions Angular actually selects, including standalone imports
// and TestBed overrides. Leave lazy directive and host lists for Angular to read.
export default (definition: IvyScope, observe: (child: IvyScope) => void, restore: Array<() => void>) => {
  const visit = (matches: IvyScope[]) => {
    for (const match of matches) {
      observeFormDeclaration(match.type, match);
      observe(match);
    }
  };
  const registry = definition.tView?.directiveRegistry;
  const directives = definition.directiveDefs;
  if (registry) {
    // TestBed can reuse a standalone view without asking for its directives again.
    visit(registry);
  } else if (directives) {
    const resolve = () => {
      const matches = directives();
      visit(matches);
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
      visit(result[0]);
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
      visit(matches);
    };
    restore.push(() => {
      definition.findHostDirectiveDefs = append;
    });
  }
};
