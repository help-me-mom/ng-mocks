import { LowerCasePipe, UpperCasePipe } from '@angular/common';
import { Component, Directive, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockDirective,
  MockPipe,
  ngMocks,
} from 'ng-mocks';

@Directive({ selector: '[standalone15736]', standalone: true })
class StandaloneDirective {}

@Component({
  selector: 'nested-15736',
  standalone: true,
  template: '',
})
class StandaloneComponent {}

@Component({
  standalone: false,
  template: "{{ 'compiled' | uppercase }}",
})
class HostComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736:declarations', () => {
  it('lets Angular validate directives, pipes and nested components at injector creation', () => {
    const directive = MockDirective(StandaloneDirective);
    const pipe = MockPipe(LowerCasePipe);
    const component = MockComponent(StandaloneComponent);

    // Check each kind independently so an error in one declaration cannot hide another.
    for (const [declaration, name, companion] of [
      [directive, directive.name, HostComponent],
      [pipe, pipe.name, HostComponent],
      [[component], component.name, HostComponent],
      [
        UpperCasePipe,
        UpperCasePipe.name,
        MockComponent(HostComponent),
      ],
    ] as const) {
      TestBed.configureTestingModule({ declarations: [declaration] });
      let message = '';
      try {
        TestBed.inject(Injector);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(name);
      expect(message).toContain('standalone');
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        declarations: [companion, declaration],
      });
      expect(() => TestBed.inject(Injector)).toThrow(
        new Error(message),
      );
      TestBed.resetTestingModule();
    }
  });

  it('renders an imported Angular pipe alongside a standalone mock', () => {
    TestBed.configureTestingModule({
      declarations: [HostComponent],
      imports: [UpperCasePipe, MockDirective(StandaloneDirective)],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('COMPILED');
  });
});
