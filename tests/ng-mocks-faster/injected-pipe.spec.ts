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
  selector: 'faster-pipe-host',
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
 * A shared module must give each fixture its own pipe stub.
 * Check that the next fixture uses the new stub and keeps the previous fixture isolated.
 */
describe('ngMocks.faster:injected pipe', () => {
  ngMocks.faster();
  beforeAll(() => MockBuilder(TargetComponent));

  it('replays the first stub', () => {
    const seeded = TestBed.inject(TargetPipe);
    ngMocks.stub(seeded, { transform: () => 'first' });
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(target.echo()).toBe('first');
  });

  it('replays a new stub on the next fixture', () => {
    const seeded = TestBed.inject(TargetPipe);
    ngMocks.stub(seeded, { transform: () => 'second' });
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(target.echo()).toBe('second');
  });
});
