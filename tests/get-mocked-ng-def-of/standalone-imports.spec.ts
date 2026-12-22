import { CommonModule } from '@angular/common';
import {
  Component,
  forwardRef,
  Injectable,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockModule,
  MockPipe,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'label', standalone: true })
class LabelPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@NgModule({ imports: [LabelPipe], exports: [LabelPipe] })
class LabelsModule {}

@Component({
  selector: 'private-label-host',
  standalone: true,
  imports: [LabelPipe],
  template: '{{ "input" | label }}',
})
class Host {}

@Component({
  selector: 'other-label-host',
  standalone: true,
  template: '',
})
class OtherHost {}

@Component({
  selector: 'private-label-outlet',
  standalone: true,
  imports: [CommonModule],
  template:
    '<ng-container *ngComponentOutlet="widget"></ng-container>',
})
class Outlet {
  public readonly widget = Host;
}

/**
 * A standalone host can use a private mock pipe through a TestBed override.
 * Lookup must follow the compiled import even if another mock was created earlier.
 */
describe('getMockedNgDefOf:standalone imports', () => {
  afterEach(() => ngMocks.reset());

  it('selects the public pipe without revisiting an unrelated private import', () => {
    const active = MockPipe(LabelPipe, () => 'active');
    let reads = 0;
    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.configureTestingModule({ imports: [active] });
    TestBed.overrideComponent(Host, {
      set: {
        imports: [
          forwardRef(() => {
            reads += 1;
            return LabelPipe;
          }),
        ],
      },
    });

    expect(getMockedNgDefOf(LabelPipe, 'p')).toBe(active);
    const before = reads;
    expect(getMockedNgDefOf(LabelPipe, 'p')).toBe(active);
    expect(reads).toBe(before);
  });

  it('does not resolve unrelated imports on a repeated service lookup', () => {
    @Injectable()
    class Logger {}

    let reads = 0;
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [Logger],
    });
    TestBed.overrideComponent(Host, {
      set: {
        imports: [
          forwardRef(() => {
            reads += 1;
            return LabelPipe;
          }),
        ],
      },
    });
    const logger = TestBed.inject(Logger);
    const before = reads;
    expect(TestBed.inject(Logger)).toBe(logger);
    expect(reads).toBe(before);
  });

  it('finds a module already resolved by its standalone host', () => {
    const earlier = MockModule(LabelsModule);
    let reads = 0;
    const moduleRef = forwardRef(() => {
      reads += 1;
      return LabelsModule;
    });
    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.overrideComponent(Host, {
      set: { imports: [moduleRef] },
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('input');
    const registered = reads;
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${LabelsModule.name}`),
    );
    expect(reads).toBe(registered);
  });

  it('finds a module resolved by a directly created standalone host', () => {
    const earlier = MockModule(LabelsModule);
    let reads = 0;
    const moduleRef = forwardRef(() => {
      reads += 1;
      return LabelsModule;
    });
    TestBed.overrideComponent(Host, {
      set: { imports: [moduleRef] },
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('input');
    const registered = reads;
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${LabelsModule.name}`),
    );
    expect(reads).toBe(registered);
  });

  it('uses the module resolved by a component created inside an outlet', () => {
    const earlier = MockModule(LabelsModule);
    let reads = 0;
    const moduleRef = forwardRef(() => {
      reads += 1;
      return LabelsModule;
    });
    TestBed.overrideComponent(Host, {
      set: { imports: [moduleRef] },
    });
    const fixture = TestBed.createComponent(Outlet);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('input');
    const registered = reads;
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${LabelsModule.name}`),
    );
    expect(reads).toBe(registered);
  });

  it('rejects an earlier mock when the host imports the real module', () => {
    const earlier = MockModule(LabelsModule);
    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.overrideComponent(Host, {
      set: { imports: [LabelsModule] },
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('input');
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${LabelsModule.name}`),
    );
  });

  it('finds the private pipe used by an exported component', () => {
    const earlier = MockPipe(LabelPipe, () => 'earlier');
    const active = MockPipe(LabelPipe, () => 'active');
    @Component({
      selector: 'private-label-consumer',
      standalone: false,
      template: '{{ "input" | label }}',
    })
    class Consumer {}

    // Only the consumer is visible to the standalone host.
    @NgModule({
      imports: [active],
      declarations: [Consumer],
      exports: [Consumer],
    })
    class ConsumerModule {}

    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.overrideComponent(Host, {
      set: {
        imports: [ConsumerModule],
        template: '<private-label-consumer></private-label-consumer>',
      },
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('active');
    expect(getMockedNgDefOf(earlier, 'p')).toBe(active);
  });

  it('finds a private mock when TestBed creates the host without importing it', () => {
    const earlier = MockPipe(LabelPipe, () => 'earlier');
    const active = MockPipe(LabelPipe, () => 'active');
    TestBed.overrideComponent(Host, { set: { imports: [active] } });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('active');
    // TestBed retains earlier fixtures, even after their host view is destroyed.
    TestBed.createComponent(OtherHost);
    expect(getMockedNgDefOf(LabelPipe, 'p')).toBe(active);
    expect(getMockedNgDefOf(earlier, 'p')).toBe(active);
    fixture.componentRef.destroy();
    expect(getMockedNgDefOf(earlier, 'p')).toBe(earlier);
  });

  it('reads the compiled pipe without resolving its forward reference again', () => {
    const active = MockPipe(LabelPipe, () => 'active');
    let reads = 0;
    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.overrideComponent(Host, {
      set: {
        imports: [
          forwardRef(() => {
            reads += 1;
            return active;
          }),
        ],
      },
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('active');

    const registered = reads;
    expect(getMockedNgDefOf(LabelPipe, 'p')).toBe(active);
    expect(reads).toBe(registered);
  });

  it('finds the mock used by the active component', () => {
    ngMocks.reset();
    const earlier = MockPipe(LabelPipe, () => 'earlier');
    const active = MockPipe(LabelPipe, () => 'active');
    TestBed.configureTestingModule({ imports: [Host] });
    TestBed.overrideComponent(Host, { set: { imports: [active] } });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('active');
    expect(getMockedNgDefOf(LabelPipe, 'p')).toBe(active);
    expect(getMockedNgDefOf(earlier, 'p')).toBe(active);
  });
});
