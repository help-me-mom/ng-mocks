import {
  Directive,
  InjectionToken,
  Input,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'ng-template',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TemplateDirective {
  @Input() public label = '';
}

@Directive({
  selector: 'ng-template[slot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SlotDirective {
  @Input('slot') public name = 'default';

  public constructor(public readonly tpl: TemplateRef<void>) {}
}

describe('mock-render-metadata:template-selector', () => {
  it('uses a matching element when its selector excludes templates', () => {
    @Directive({
      selector: '[slot]:not(ng-template), ng-template[anchor]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ElementDirective {
      @Input() public slot = '';
    }

    TestBed.configureTestingModule({
      declarations: [ElementDirective],
    });
    const fixture = MockRender(ElementDirective, { slot: 'header' });
    expect(fixture.point.componentInstance.slot).toBe('header');
    expect(fixture.point.nativeNode.nodeType).toBe(1);
  });

  it('uses the directive on the template anchor as the fixture point', () => {
    TestBed.configureTestingModule({
      declarations: [TemplateDirective],
    });
    const fixture = MockRender(TemplateDirective, { label: 'bound' });
    // Angular keeps the anchor out of the list of child elements.
    const anchor = ngMocks.reveal(fixture, TemplateDirective);
    const target = anchor.injector.get(TemplateDirective);
    expect(target.label).toBe('bound');
    expect(fixture.point.componentInstance).toBe(target);
    expect(fixture.point.nativeNode).toBe(anchor.nativeNode);
    expect(ngMocks.findAll(fixture.point, 'missing')).toEqual([]);
    expect(() => ngMocks.find(fixture.point, 'missing')).toThrow();
  });

  it('supports direct debug queries on a template point', () => {
    TestBed.configureTestingModule({ declarations: [SlotDirective] });
    const fixture = MockRender(SlotDirective, { slot: 'header' });
    expect(fixture.point.children).toEqual([]);
    expect(fixture.point.childNodes).toEqual([]);
    expect(fixture.point.query(By.css('span'))).toBeFalsy();
    expect(fixture.point.queryAll(By.css('span'))).toEqual([]);
    expect(fixture.point.queryAllNodes(() => true)).toEqual([]);
  });

  it('injects the template when a bound input completes the selector', () => {
    TestBed.configureTestingModule({ declarations: [SlotDirective] });
    const fixture = MockRender(SlotDirective, { slot: 'header' });
    const target = fixture.point.componentInstance;
    expect(target.tpl.elementRef.nativeElement).toBe(
      fixture.point.nativeNode,
    );
    expect(target.name).toBe('header');

    fixture.componentInstance.slot = 'footer';
    fixture.detectChanges();
    expect(target.name).toBe('footer');
  });

  it('keeps the input default when the selector attribute is unbound', () => {
    TestBed.configureTestingModule({ declarations: [SlotDirective] });
    // Adding a literal slot attribute would overwrite the initializer.
    const fixture = MockRender(SlotDirective, {});
    const target = fixture.point.componentInstance;
    expect(target.tpl.elementRef.nativeElement).toBe(
      fixture.point.nativeNode,
    );
    expect(target.name).toBe('default');
  });

  it('uses a template when the selector changes after factory installation', () => {
    TestBed.configureTestingModule({
      declarations: [SlotDirective],
    }).overrideDirective(SlotDirective, {
      set: { selector: '[slot]' },
    });
    const render = MockRenderFactory(SlotDirective, []);
    // Install the generated element before the override requires a template anchor.
    render.configureTestBed();
    TestBed.overrideDirective(SlotDirective, {
      set: { selector: 'ng-template[slot]' },
    });

    const fixture = render();
    const target = fixture.point.componentInstance;
    expect(target.tpl.elementRef.nativeElement).toBe(
      fixture.point.nativeNode,
    );
    expect(target.name).toBe('default');
  });

  it('keeps providers on the anchor of each installed factory', () => {
    TestBed.configureTestingModule({ declarations: [SlotDirective] });
    const token = new InjectionToken<string>('slot');
    const bound = MockRenderFactory(SlotDirective, undefined, {
      providers: [{ provide: token, useValue: 'bound' }],
    });
    const unbound = MockRenderFactory(SlotDirective, [], {
      providers: [{ provide: token, useValue: 'unbound' }],
    });
    // Both factories share the testing module and select the same tag.
    bound.configureTestBed();
    unbound.configureTestBed();

    const first = bound();
    const second = unbound();
    expect(first.point.providerTokens).toContain(token);
    expect(first.point.injector.get(token)).toBe('bound');
    expect(second.point.providerTokens).toContain(token);
    expect(second.point.injector.get(token)).toBe('unbound');
    expect(first.point.componentInstance.name).toBeNull();
    expect(second.point.componentInstance.name).toBe('default');
  });
});
