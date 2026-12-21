import {
  Component,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Pipe({ name: 'target', standalone: false })
class TargetPipe implements PipeTransform {
  public transform(value: string): string {
    return 'real:' + value;
  }
}

@NgModule({
  declarations: [TargetPipe],
  exports: [TargetPipe],
  providers: [TargetPipe],
})
class TargetModule {}

@Component({
  selector: 'reset-pipe-host',
  template: '',
  standalone: true,
  imports: [TargetModule],
})
class TargetComponent {
  public constructor(public readonly targetPipe: TargetPipe) {}
}

/**
 * The active pipe must remain available while Angular destroys its fixture.
 * Check reset after normal and failed destruction, including configurations
 * that disable automatic module teardown.
 */
describe('TestBed.resetTestingModule:injected pipe', () => {
  it('keeps the active pipe during fixture destruction when module teardown is disabled', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(TargetComponent).build(),
      teardown: { destroyAfterEach: false },
    });
    const seed = TestBed.inject(TargetPipe);
    const fixture = TestBed.createComponent(TargetComponent);
    const live = fixture.componentInstance.targetPipe;
    expect(live).not.toBe(seed);
    expect(TestBed.inject(TargetPipe)).toBe(live);
    let seen: TargetPipe | null | undefined;
    fixture.componentRef.onDestroy(() => {
      seen = TestBed.inject(TargetPipe, null);
    });

    TestBed.resetTestingModule();
    expect(seen).toBe(live);
  });

  it('resets the injector after a failing fixture with module teardown disabled', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(TargetComponent).build(),
      teardown: { destroyAfterEach: false, rethrowErrors: true },
    });
    // TestBed tracks the local declaration only after the test requests the original seed.
    const seed = TestBed.inject(TargetPipe);
    const fixture = TestBed.createComponent(TargetComponent);
    const live = fixture.componentInstance.targetPipe;
    expect(live).not.toBe(seed);
    expect(TestBed.inject(TargetPipe)).toBe(live);
    let seen: TargetPipe | null | undefined;
    fixture.componentRef.onDestroy(() => {
      seen = TestBed.inject(TargetPipe, null);
      throw new Error('fixture teardown');
    });
    const log = console.error;
    let errors = 0;
    ngMocks.stubMember(console, 'error', () => {
      errors += 1;
    });
    try {
      expect(() => TestBed.resetTestingModule()).toThrow();
      expect(errors).toBe(1);
      expect(seen).toBe(live);
    } finally {
      ngMocks.stubMember(console, 'error', log);
    }

    TestBed.configureTestingModule(
      MockBuilder(TargetComponent).build(),
    );
    expect(TestBed.inject(TargetPipe)).not.toBe(live);
  });

  it('retains the active pipe until the fixture finishes teardown', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(TargetComponent).build(),
      teardown: { destroyAfterEach: true },
    });
    const seed = TestBed.inject(TargetPipe);
    const fixture = TestBed.createComponent(TargetComponent);
    const live = fixture.componentInstance.targetPipe;
    expect(live).not.toBe(seed);
    expect(TestBed.inject(TargetPipe)).toBe(live);
    let seen: TargetPipe | undefined;
    fixture.componentRef.onDestroy(() => {
      seen = TestBed.inject(TargetPipe);
    });

    TestBed.resetTestingModule();
    expect(seen).toBe(live);

    TestBed.configureTestingModule(
      MockBuilder(TargetComponent).build(),
    );
    const next = TestBed.inject(TargetPipe);
    expect(next).not.toBe(seed);
    expect(next).not.toBe(live);
  });
});
