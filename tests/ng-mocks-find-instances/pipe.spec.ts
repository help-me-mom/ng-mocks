import {
  Component,
  Directive,
  Pipe,
  PipeTransform,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'label',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LabelPipe implements PipeTransform {
  public nodeType = 'label';
  public reads = 0;

  public get nodeName(): string {
    this.reads += 1;
    return 'label';
  }

  public transform(value: string): string {
    return value;
  }
}

// View Engine can share a pure pipe across the entire view.
@Pipe({
  name: 'title',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  pure: false,
})
class TitlePipe implements PipeTransform {
  public value = '';

  public transform(value: string): string {
    this.value = value;
    return value;
  }
}

@Component({
  selector: 'title-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TitleHost {}

@Directive({
  selector: '[withContainer]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ContainerDirective {
  public constructor(public readonly container: ViewContainerRef) {}
}

describe('ng-mocks-find-instances:pipe', () => {
  it('distinguishes a pipe with a nodeName getter from a DOM node', () => {
    TestBed.configureTestingModule({ declarations: [LabelPipe] });
    const fixture = MockRender('<span>{{ "text" | label }}</span>');
    const element = ngMocks.find(fixture, 'span');

    expect(ngMocks.formatText(element)).toBe('text');
    const pipe = ngMocks.get(element, LabelPipe);
    expect(ngMocks.findInstance(element, LabelPipe)).toBe(pipe);
    expect(ngMocks.findInstances(element, LabelPipe)).toEqual([pipe]);
    expect(pipe.reads).toBe(0);
  });

  it('finds a pipe on the element with the property binding only', () => {
    TestBed.configureTestingModule({ declarations: [TitlePipe] });
    const fixture = MockRender(
      `<span [title]="'first' | title"></span><span></span>`,
    );
    const [bound, sibling] = ngMocks.findAll(fixture, 'span');
    expect(bound.nativeElement.title).toBe('first');

    const pipe = ngMocks.get(bound, TitlePipe);
    expect(pipe.value).toBe('first');
    expect(ngMocks.findInstance(bound, TitlePipe)).toBe(pipe);
    expect(ngMocks.findInstances(bound, TitlePipe)).toEqual([pipe]);
    expect(ngMocks.findInstances(sibling, TitlePipe)).toEqual([]);
  });

  it('finds an attribute binding pipe on a component host', () => {
    TestBed.configureTestingModule({
      declarations: [TitlePipe, TitleHost],
    });
    const fixture = MockRender(
      `<title-host [attr.title]="'host' | title"></title-host>`,
    );
    const host = ngMocks.find(fixture, TitleHost);
    expect(host.nativeElement.title).toBe('host');

    const pipe = ngMocks.get(host, TitlePipe);
    expect(pipe.value).toBe('host');
    expect(ngMocks.findInstance(host, TitlePipe)).toBe(pipe);
    expect(ngMocks.findInstances(fixture, TitlePipe)).toEqual([pipe]);
  });

  it('finds a pipe on a component host that also owns a view container', () => {
    TestBed.configureTestingModule({
      declarations: [TitlePipe, TitleHost, ContainerDirective],
    });
    const fixture = MockRender(
      `<title-host withContainer [attr.title]="'wrapped' | title"></title-host>`,
    );
    const host = ngMocks.find(fixture, TitleHost);
    // Injecting ViewContainerRef wraps the component view in a container.
    const directive = host.injector.get(ContainerDirective);
    expect(directive.container.element.nativeElement).toBe(
      host.nativeElement,
    );
    expect(host.nativeElement.title).toBe('wrapped');

    const pipe = ngMocks.get(host, TitlePipe);
    expect(pipe.value).toBe('wrapped');
    expect(ngMocks.findInstances(host, TitlePipe)).toEqual([pipe]);
  });
});
