import { NgModule, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockModule,
  MockPipe,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Pipe({
  name: 'registered',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RegisteredPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

describe('getMockedNgDefOf:registered pipe', () => {
  it('returns the active pipe when all TestBed declarations are mocks', () => {
    const active = MockPipe(RegisteredPipe, () => 'active');
    TestBed.configureTestingModule({ declarations: [active] });
    const fixture = MockRender('{{ "input" | registered }}');

    expect(ngMocks.formatText(fixture)).toBe('active');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
    expect(getMockedNgDefOf(RegisteredPipe)).toBe(active);
  });

  it('finds the mock exported through a public module', () => {
    const active = MockPipe(RegisteredPipe, () => 'exported');
    @NgModule({ declarations: [active], exports: [active] })
    class PipesModule {}

    @NgModule({ exports: [PipesModule] })
    class PublicModule {}

    TestBed.configureTestingModule({ imports: [PublicModule] });
    const fixture = MockRender('{{ "input" | registered }}');
    expect(ngMocks.formatText(fixture)).toBe('exported');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('finds a pipe provided by a kept testing module', async () => {
    const active = MockPipe(RegisteredPipe, () => 'kept');
    @NgModule({ declarations: [active], exports: [active] })
    class KeptPipesModule {}

    await MockBuilder().keep(KeptPipesModule);
    const fixture = MockRender('{{ "input" | registered }}');
    expect(ngMocks.formatText(fixture)).toBe('kept');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBe(active);
  });

  it('forgets the previous pipe when TestBed resets', () => {
    const first = MockPipe(RegisteredPipe, () => 'first');
    TestBed.configureTestingModule({ declarations: [first] });
    expect(getMockedNgDefOf(RegisteredPipe)).toBe(first);
    TestBed.resetTestingModule();

    const second = MockPipe(RegisteredPipe, () => 'second');
    TestBed.configureTestingModule({ declarations: [second] });
    expect(second).not.toBe(first);
    expect(getMockedNgDefOf(RegisteredPipe)).toBe(second);
  });

  it('finds an exported mock added after a builder configuration', () => {
    @NgModule({
      declarations: [RegisteredPipe],
      exports: [RegisteredPipe],
    })
    class LaterPipesModule {}

    TestBed.configureTestingModule(MockBuilder().build());
    TestBed.configureTestingModule({
      imports: [MockModule(LaterPipesModule)],
    });
    const fixture = MockRender('{{ "input" | registered }}');
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(getMockedNgDefOf(RegisteredPipe, 'p')).toBeDefined();
  });
});
