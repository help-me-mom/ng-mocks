import {
  Component,
  Directive,
  Injectable,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public echo() {
    return 'source';
  }
}

@Directive({ selector: '[editor]', ['standalone' as never]: false })
class EditorDirective extends Service {
  @Input() public editor = '';
}

@Component({
  selector: 'view-child',
  ['standalone' as never]: false,
  template: '',
})
class ChildComponent {
  @Input() public name = '';

  public echo() {
    return 'source';
  }
}

@Component({
  selector: 'view-parent',
  ['standalone' as never]: false,
  template:
    '<view-child name="first" editor="left"></view-child><view-child name="second" editor="right"></view-child>',
})
class ParentComponent {}

/**
 * A method supplied to MockBuilder could reach the injected mock but miss rendered instances.
 * Check directive mocks with and without a prior provider lookup and component mocks on two nodes.
 * Each instance must use the supplied method while retaining its own bound input.
 */
describe('MockBuilder:declaration partials', () => {
  it('uses the directive method when the provider is requested before rendering', async () => {
    const echo = () => 'configured';
    await MockBuilder(ParentComponent)
      .mock(ChildComponent)
      .mock(EditorDirective, { echo });
    expect(ngMocks.get(EditorDirective).echo).toBe(echo);

    const fixture = TestBed.createComponent(ParentComponent);
    fixture.detectChanges();
    // Limit this check to the two rendered directives. The module also provides EditorDirective.
    const nodes = ngMocks.findAll(fixture, EditorDirective);
    expect(nodes.length).toBe(2);
    const editors = [
      ngMocks.get(nodes[0], EditorDirective),
      ngMocks.get(nodes[1], EditorDirective),
    ];
    expect(editors[0].echo).toBe(echo);
    expect(editors[1].echo).toBe(echo);
    expect(editors[0].editor).toBe('left');
    expect(editors[1].editor).toBe('right');
  });

  it('uses the same directive method without a prior provider lookup', async () => {
    const echo = () => 'configured';
    await MockBuilder(ParentComponent)
      .mock(ChildComponent)
      .mock(EditorDirective, { echo });

    const fixture = TestBed.createComponent(ParentComponent);
    fixture.detectChanges();
    // Limit this check to the two rendered directives. The module also provides EditorDirective.
    const nodes = ngMocks.findAll(fixture, EditorDirective);
    expect(nodes.length).toBe(2);
    const editors = [
      ngMocks.get(nodes[0], EditorDirective),
      ngMocks.get(nodes[1], EditorDirective),
    ];
    expect(editors[0].echo).toBe(echo);
    expect(editors[1].echo).toBe(echo);
    expect(editors[0].editor).toBe('left');
    expect(editors[1].editor).toBe('right');
  });

  it('uses the component method without replacing local bindings', async () => {
    const echo = () => 'configured';
    await MockBuilder(ParentComponent)
      .mock(ChildComponent, { echo })
      .mock(EditorDirective);

    const fixture = TestBed.createComponent(ParentComponent);
    fixture.detectChanges();
    const children = ngMocks.findInstances(fixture, ChildComponent);
    expect(children[0].echo).toBe(echo);
    expect(children[1].echo).toBe(echo);
    expect(children[0].name).toBe('first');
    expect(children[1].name).toBe('second');
  });
});
