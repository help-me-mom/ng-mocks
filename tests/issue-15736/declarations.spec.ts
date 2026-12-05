import {
  Component,
  Directive,
  Injector,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockDirective, MockPipe } from 'ng-mocks';

@Component({
  selector: 'declaration-host-15736',
  standalone: false,
  template: '',
})
class HostComponent {}

@Directive({ selector: '[standalone15736]', standalone: true })
class StandaloneDirective {}

@Pipe({ name: 'standalone15736', standalone: true })
class StandalonePipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@Component({
  selector: 'nested-standalone-15736',
  standalone: true,
  template: '',
})
class NestedComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736:declarations', () => {
  it('lets Angular validate standalone directives and pipes when the module injector is created', () => {
    const directive = MockDirective(StandaloneDirective);
    const pipe = MockPipe(StandalonePipe);

    // With only mock entries, Angular receives these declarations directly.
    TestBed.configureTestingModule({
      declarations: [directive, pipe],
    });
    let message = '';
    try {
      TestBed.inject(Injector);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(directive.name);
    expect(message).toContain(pipe.name);
    expect(message).toContain('standalone');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [HostComponent, directive, pipe],
    });
    expect(() => TestBed.inject(Injector)).toThrow(
      new Error(message),
    );
  });

  it('preserves when Angular validates a component inside a nested declarations array', () => {
    const component = MockComponent(NestedComponent);

    // Angular's immediate component check visits the top-level entries.
    TestBed.configureTestingModule({ declarations: [[component]] });
    let message = '';
    try {
      TestBed.inject(Injector);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(component.name);
    expect(message).toContain('standalone');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [HostComponent, [component]],
    });
    expect(() => TestBed.inject(Injector)).toThrow(
      new Error(message),
    );
  });
});
