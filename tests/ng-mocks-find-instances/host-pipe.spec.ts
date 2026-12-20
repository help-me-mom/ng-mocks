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
  template: "{{ 'body' | title }}",
})
class TitleHost {}

@Directive({
  selector: '[withContainer]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ContainerDirective {
  public constructor(public readonly container: ViewContainerRef) {}
}

/**
 * A pipe on a component's host can be mistaken for one inside its view.
 * Check that lookup distinguishes the attribute pipe from the text pipe.
 */
describe('ng-mocks-find-instances:host pipe', () => {
  it('distinguishes an attribute pipe from a text pipe inside the component', () => {
    TestBed.configureTestingModule({
      declarations: [TitlePipe, TitleHost],
    });
    const fixture = MockRender(
      `<title-host [attr.title]="'host' | title"></title-host>`,
    );
    const host = ngMocks.find(fixture, TitleHost);
    const attribute = ngMocks.get(host, TitlePipe);
    const text = ngMocks.get(host.childNodes[0], TitlePipe);
    expect(attribute.value).toBe('host');
    expect(text.value).toBe('body');
    expect(ngMocks.findInstances(host, TitlePipe)).toEqual([
      attribute,
      text,
    ]);
  });

  it('prefers the host attribute when a view container wraps the component', () => {
    TestBed.configureTestingModule({
      declarations: [TitlePipe, TitleHost, ContainerDirective],
    });
    const fixture = MockRender(
      `<title-host withContainer [attr.title]="'wrapped' | title"></title-host>`,
    );
    const host = ngMocks.find(fixture, TitleHost);
    expect(ngMocks.get(host, TitlePipe).value).toBe('wrapped');
    expect(ngMocks.get(host.childNodes[0], TitlePipe).value).toBe(
      'body',
    );
  });

  it('finds the text pipe inside a component without a host binding', () => {
    TestBed.configureTestingModule({
      declarations: [TitlePipe, TitleHost],
    });
    const fixture = MockRender('<title-host></title-host>');
    const host = ngMocks.find(fixture, TitleHost);
    expect(ngMocks.findInstance(host, TitlePipe).value).toBe('body');
    expect(ngMocks.findInstances(host, TitlePipe).length).toBe(1);
  });
});
