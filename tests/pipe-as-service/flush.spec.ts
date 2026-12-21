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
  selector: 'flush-pipe-host',
  template: '',
  standalone: true,
  imports: [TargetModule],
})
class TargetComponent {
  public constructor(public readonly targetPipe: TargetPipe) {}
  public echo() {
    return this.targetPipe.transform('test');
  }
}

/**
 * A flush replaces the injector while the compiled module stays available.
 * Check that a new pipe stub takes effect and that teardown cannot leak a stub.
 */
describe('ngMocks.flushTestBed:injected pipe', () => {
  it('replays a new pipe stub after an explicit flush', async () => {
    await MockBuilder(TargetComponent);
    const first = TestBed.inject(TargetPipe);
    ngMocks.stub(first, { transform: () => 'first' });
    expect(
      TestBed.createComponent(
        TargetComponent,
      ).componentInstance.echo(),
    ).toBe('first');

    ngMocks.flushTestBed();
    const second = TestBed.inject(TargetPipe);
    expect(second).not.toBe(first);
    ngMocks.stub(second, { transform: () => 'second' });
    const next =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(next.echo()).toBe('second');
    expect(TestBed.inject(TargetPipe)).toBe(next.targetPipe);
  });

  it('discards a pipe stub created during fixture teardown', () => {
    TestBed.configureTestingModule({
      ...MockBuilder(TargetComponent).build(),
      teardown: { destroyAfterEach: true },
    });
    const first = TestBed.createComponent(TargetComponent);
    const outgoing: TargetPipe[] = [];
    first.componentRef.onDestroy(() => {
      // The old injector is still available while Angular destroys its fixtures.
      const pipe = TestBed.inject(TargetPipe);
      ngMocks.stub(pipe, { transform: () => 'outgoing' });
      outgoing.push(pipe);
    });

    ngMocks.flushTestBed();
    expect(outgoing.length).toBe(1);
    const next =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(next.targetPipe).not.toBe(outgoing[0]);
    expect(next.echo()).toBeUndefined();
  });
});
