import {
  Component,
  Directive,
  Injectable,
  NgModule,
  Pipe,
  PipeTransform,
  VERSION,
} from '@angular/core';

import { MockBuilder } from 'ng-mocks';

// @TODO remove with A5 support
const injectableRootServiceArgs = [
  {
    providedIn: 'root',
  } as never,
];

@Injectable(...injectableRootServiceArgs)
class RootService {}

@Injectable()
class MissingService {}

@Pipe({
  name: 'missing',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class MissingPipe implements PipeTransform {
  constructor(public readonly missing: MissingService) {}

  transform(): string {
    return this.constructor.name;
  }
}

@Directive({
  selector: 'missing',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class MissingDirective {
  constructor(public readonly missing: MissingService) {}
}

@Component({
  selector: 'missing',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'missing',
})
class MissingComponent {
  constructor(public readonly missing: MissingService) {}
}

@NgModule({})
class MissingModule {}

@Injectable()
class TargetService {
  constructor(public readonly root: RootService) {}
}

@Pipe({
  name: 'target',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  constructor(
    public readonly target: TargetService,
    public readonly root: RootService,
  ) {}

  transform(): string {
    return this.constructor.name;
  }
}

@Directive({
  selector: 'target-2647-errors',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  constructor(
    public readonly target: TargetService,
    public readonly root: RootService,
  ) {}
}

@Component({
  selector: 'target-2647-errors',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'target',
})
class TargetComponent {
  constructor(
    public readonly target: TargetService,
    public readonly root: RootService,
  ) {}
}

@NgModule({
  declarations: [TargetComponent, TargetDirective, TargetPipe],
  providers: [TargetService],
})
class TargetModule {}

describe('issue-2647:errors', () => {
  describe('strict', () => {
    describe('.keep', () => {
      it('identifies the missing string token in the error', () => {
        const builder = MockBuilder(undefined, TargetModule).keep(
          'API-URL',
        );
        let message = '';
        try {
          builder.build();
        } catch (error) {
          message = (error as Error).message;
        }

        expect(message).toContain(
          'MockBuilder has found a missing dependency',
        );
        expect(message).toContain('API-URL');
      });

      it('throws on missing provided service', () => {
        const builder = MockBuilder(TargetService, TargetModule).keep(
          MissingService,
        );
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingService.name}`,
          );
        }
      });

      it('succeeds on root service', () => {
        if (Number.parseInt(VERSION.major, 10) <= 5) {
          // @TODO pending('Need Angular > 5');
          expect(true).toBeTruthy();

          return;
        }

        const builder = MockBuilder(TargetService, TargetModule).keep(
          RootService,
        );
        expect(() => builder.build()).not.toThrow();
      });

      it('throws on missing pipe ', () => {
        const builder = MockBuilder(TargetPipe, TargetModule).keep(
          MissingPipe,
        );
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingPipe.name}`,
          );
        }
      });

      it('throws on missing directive', () => {
        const builder = MockBuilder(
          TargetDirective,
          TargetModule,
        ).keep(MissingDirective);
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingDirective.name}`,
          );
        }
      });

      it('throws on missing component', () => {
        const builder = MockBuilder(
          TargetComponent,
          TargetModule,
        ).keep(MissingComponent);
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingComponent.name}`,
          );
        }
      });

      it('throws on missing module', () => {
        const builder = MockBuilder(TargetModule, []).keep(
          MissingModule,
        );
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingModule.name}`,
          );
        }
      });
    });

    describe('.mock', () => {
      it('reports an empty string token as a missing dependency', () => {
        const builder = MockBuilder(undefined, TargetModule).mock(
          '',
          false,
        );
        let message = '';
        try {
          builder.build();
        } catch (error) {
          message = (error as Error).message;
        }

        expect(message).toContain(
          'MockBuilder has found a missing dependency',
        );
        expect(message).toContain('""');
      });

      it('throws on missing provided service', () => {
        const builder = MockBuilder(TargetService, TargetModule).mock(
          MissingService,
        );
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingService.name}`,
          );
        }
      });

      it('succeeds on root service', () => {
        if (Number.parseInt(VERSION.major, 10) <= 5) {
          // @TODO pending('Need Angular > 5');
          expect(true).toBeTruthy();

          return;
        }

        const builder = MockBuilder(TargetService, TargetModule).mock(
          RootService,
        );
        expect(() => builder.build()).not.toThrow();
      });

      it('throws on missing pipe ', () => {
        const builder = MockBuilder(TargetPipe, TargetModule).mock(
          MissingPipe,
        );
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingPipe.name}`,
          );
        }
      });

      it('throws on missing directive', () => {
        const builder = MockBuilder(
          TargetDirective,
          TargetModule,
        ).mock(MissingDirective);
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingDirective.name}`,
          );
        }
      });

      it('throws on missing component', () => {
        const builder = MockBuilder(
          TargetComponent,
          TargetModule,
        ).mock(MissingComponent);
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingComponent.name}`,
          );
        }
      });

      it('throws on missing module', () => {
        const builder = MockBuilder(TargetModule, []).mock(
          MissingModule,
        );
        try {
          builder.build();
          fail('an error expected');
        } catch (error) {
          expect((error as Error).message).toContain(
            `MockBuilder has found a missing dependency: ${MissingModule.name}`,
          );
        }
      });
    });

    describe('.exclude', () => {
      it('succeeds on missing provided service', () => {
        const builder = MockBuilder(
          TargetService,
          TargetModule,
        ).exclude(MissingService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing root service', () => {
        if (Number.parseInt(VERSION.major, 10) <= 5) {
          // @TODO pending('Need Angular > 5');
          expect(true).toBeTruthy();

          return;
        }

        const builder = MockBuilder(
          TargetService,
          TargetModule,
        ).exclude(RootService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing pipe ', () => {
        const builder = MockBuilder(TargetPipe, TargetModule).exclude(
          MissingPipe,
        );
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing directive', () => {
        const builder = MockBuilder(
          TargetDirective,
          TargetModule,
        ).exclude(MissingDirective);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing component', () => {
        const builder = MockBuilder(
          TargetComponent,
          TargetModule,
        ).exclude(MissingComponent);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing module', () => {
        const builder = MockBuilder(TargetModule, []).exclude(
          MissingModule,
        );
        expect(() => builder.build()).not.toThrow();
      });
    });
  });

  describe('flex', () => {
    describe('.keep', () => {
      it('succeeds on missing provided service', () => {
        const builder = MockBuilder(TargetService)
          .mock(TargetModule)
          .keep(MissingService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on root service', () => {
        if (Number.parseInt(VERSION.major, 10) <= 5) {
          // @TODO pending('Need Angular > 5');
          expect(true).toBeTruthy();

          return;
        }

        const builder = MockBuilder(TargetService)
          .mock(TargetModule)
          .keep(RootService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing pipe ', () => {
        const builder = MockBuilder(TargetPipe)
          .mock(TargetModule)
          .keep(MissingPipe);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing directive', () => {
        const builder = MockBuilder(TargetDirective)
          .mock(TargetModule)
          .keep(MissingDirective);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing component', () => {
        const builder = MockBuilder(TargetComponent)
          .mock(TargetModule)
          .keep(MissingComponent);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing module', () => {
        const builder = MockBuilder(TargetModule).keep(MissingModule);
        expect(() => builder.build()).not.toThrow();
      });
    });

    describe('.mock', () => {
      it('succeeds on missing provided service', () => {
        const builder = MockBuilder(TargetService)
          .mock(TargetModule)
          .mock(MissingService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on root service', () => {
        if (Number.parseInt(VERSION.major, 10) <= 5) {
          // @TODO pending('Need Angular > 5');
          expect(true).toBeTruthy();

          return;
        }

        const builder = MockBuilder(TargetService)
          .mock(TargetModule)
          .mock(RootService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing pipe ', () => {
        const builder = MockBuilder(TargetPipe)
          .mock(TargetModule)
          .mock(MissingPipe);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing directive', () => {
        const builder = MockBuilder(TargetDirective)
          .mock(TargetModule)
          .mock(MissingDirective);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing component', () => {
        const builder = MockBuilder(TargetComponent)
          .mock(TargetModule)
          .mock(MissingComponent);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing module', () => {
        const builder = MockBuilder(TargetModule).mock(MissingModule);
        expect(() => builder.build()).not.toThrow();
      });
    });

    describe('.exclude', () => {
      it('succeeds on missing provided service', () => {
        const builder = MockBuilder(TargetService)
          .mock(TargetModule)
          .exclude(MissingService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on root service', () => {
        if (Number.parseInt(VERSION.major, 10) <= 5) {
          // @TODO pending('Need Angular > 5');
          expect(true).toBeTruthy();

          return;
        }

        const builder = MockBuilder(TargetService)
          .mock(TargetModule)
          .exclude(RootService);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing pipe ', () => {
        const builder = MockBuilder(TargetPipe)
          .mock(TargetModule)
          .exclude(MissingPipe);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing directive', () => {
        const builder = MockBuilder(TargetDirective)
          .mock(TargetModule)
          .exclude(MissingDirective);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing component', () => {
        const builder = MockBuilder(TargetComponent)
          .mock(TargetModule)
          .exclude(MissingComponent);
        expect(() => builder.build()).not.toThrow();
      });

      it('succeeds on missing module', () => {
        const builder =
          MockBuilder(TargetModule).exclude(MissingModule);
        expect(() => builder.build()).not.toThrow();
      });
    });
  });
});
