import { Directive, ViewContainerRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[hostContainer]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ContainerHost {
  public constructor(public readonly container: ViewContainerRef) {}
}

/**
 * A View Engine element can lack a local view container.
 * Verify that the lookup returns the supplied fallback in that case.
 */
describe('ng-mocks-find-instance-token:local container', () => {
  // View Engine creates a container only on the nodes that request one.
  if (
    !(ContainerHost as typeof ContainerHost & { ɵdir?: object }).ɵdir
  ) {
    it('keeps the fallback for an element without a container in View Engine', () => {
      const fixture = MockRender('<section><span></span></section>');
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(ViewContainerRef)).toBeNull();
      expect(ngMocks.get(child, ViewContainerRef, 'missing')).toBe(
        'missing',
      );
      expect(
        ngMocks.findInstance(child, ViewContainerRef, 'missing'),
      ).toBe('missing');
      expect(ngMocks.findInstances(child, ViewContainerRef)).toEqual(
        [],
      );
    });

    it('does not report a missing child container under a real parent container', () => {
      TestBed.configureTestingModule({
        declarations: [ContainerHost],
      });
      const fixture = MockRender(
        '<section hostContainer><span></span></section>',
      );
      const parent = ngMocks.find(fixture, ContainerHost);
      const child = ngMocks.find(parent, 'span');
      const container = ngMocks.get(parent, ContainerHost).container;
      expect(
        parent.injector.get(ViewContainerRef) === container,
      ).toBe(true);
      expect(child.injector.get(ViewContainerRef)).toBeNull();
      expect(ngMocks.get(child, ViewContainerRef, 'missing')).toBe(
        'missing',
      );
      expect(
        ngMocks.findInstance(child, ViewContainerRef, 'missing'),
      ).toBe('missing');
      expect(ngMocks.findInstances(child, ViewContainerRef)).toEqual(
        [],
      );
      expect(ngMocks.findInstances(parent, ViewContainerRef)).toEqual(
        [container],
      );
    });

    return;
  }

  it('gets the container without creating a parent anchor', () => {
    const fixture = MockRender(
      '<section><span></span></section><aside></aside>',
    );
    const child = ngMocks.find(fixture, 'span');
    const parent = ngMocks.find(fixture, 'section').nativeElement;
    const next = ngMocks.find(fixture, 'aside').nativeElement;
    child.injector.get(ViewContainerRef);
    expect(parent.nextSibling).toBe(next);

    const ref = ngMocks.get(child, ViewContainerRef);
    expect(ref.element.nativeElement).toBe(child.nativeElement);
    expect(parent.nextSibling).toBe(next);
  });

  it('finds the first local container without changing the enclosing element', () => {
    const fixture = MockRender(
      '<section><span></span></section><aside></aside>',
    );
    const child = ngMocks.find(fixture, 'span');
    const parent = ngMocks.find(fixture, 'section').nativeElement;
    const next = parent.nextSibling;
    const ref = ngMocks.findInstance(child, ViewContainerRef);
    expect(ref.element.nativeElement).toBe(child.nativeElement);
    expect(parent.nextSibling).toBe(next);
  });

  it('finds the descendant containers without changing the enclosing element', () => {
    const fixture = MockRender(
      '<section><span><b></b></span></section><aside></aside>',
    );
    const child = ngMocks.find(fixture, 'span');
    const parent = ngMocks.find(fixture, 'section').nativeElement;
    const next = parent.nextSibling;
    const refs = ngMocks.findInstances(child, ViewContainerRef);
    expect(refs.length).toBe(2);
    expect(refs[0].element.nativeElement).toBe(child.nativeElement);
    expect(refs[1].element.nativeElement).toBe(
      ngMocks.find(child, 'b').nativeElement,
    );
    expect(parent.nextSibling).toBe(next);
  });
});
