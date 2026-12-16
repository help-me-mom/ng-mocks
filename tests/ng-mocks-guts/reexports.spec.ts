import {
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, ngMocks } from 'ng-mocks';

const MULTI = new InjectionToken<string[]>('multi');

@Injectable()
class TargetService {}

@Pipe({
  name: 'reexported',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@NgModule({
  declarations: [TargetPipe],
  exports: [TargetPipe],
  providers: [
    TargetService,
    { provide: MULTI, multi: true, useValue: 'exported' },
  ],
})
class TargetModule {}

describe('ng-mocks-guts:re-exports', () => {
  it('keeps provider order when unpacking a module that only re-exports its dependency', () => {
    @NgModule({
      exports: [forwardRef(() => TargetModule)],
      providers: [
        { provide: MULTI, multi: true, useValue: 'parent' },
      ],
    })
    class ParentModule {}

    TestBed.configureTestingModule({ imports: [ParentModule] });
    const native = ngMocks.get(MULTI);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(ngMocks.guts(MULTI, ParentModule));
    expect(ngMocks.get(MULTI)).toEqual(native);
    expect(isMockOf(ngMocks.get(TargetService), TargetService)).toBe(
      true,
    );
  });

  it('skips an excluded module when unpacking its re-export', () => {
    @NgModule({ exports: [TargetModule] })
    class ExcludedModule {}

    TestBed.configureTestingModule(
      ngMocks.guts(MULTI, ExcludedModule, TargetModule),
    );
    expect(() => ngMocks.get(MULTI)).toThrow();
    expect(() => ngMocks.get(TargetService)).toThrow();
  });

  it('imports the same module once and leaves its exported pipe in that module', () => {
    let reads = 0;
    const dependency = forwardRef(() => {
      reads += 1;
      return TargetModule;
    });
    @NgModule({
      imports: [dependency],
      exports: [dependency, TargetPipe],
    })
    class SharedModule {}

    const metadata = ngMocks.guts(MULTI, SharedModule);
    expect(reads).toBe(1);
    expect(metadata.declarations).toEqual([]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['exported']);
  });
});
