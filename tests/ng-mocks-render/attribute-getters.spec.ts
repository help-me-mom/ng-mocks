import {
  Component,
  ContentChild,
  Directive,
  Input,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[slot]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SlotDirective {
  @Input('region') public name = '';
  public aliasReads = 0;
  public inputReads = 0;
  private label = '';

  // The public alias is also the name of an unrelated property.
  public get region(): string {
    this.aliasReads += 1;
    return 'unrelated';
  }

  @Input() public set caption(value: string) {
    this.label = value;
  }

  public get caption(): string {
    this.inputReads += 1;
    return this.label;
  }
}

@Directive({
  selector: '[requiredRegion]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RequiredRegionDirective {
  private current?: string;

  @Input('region') public set area(value: string) {
    this.current = value;
  }

  public get area(): string {
    if (this.current === undefined) {
      throw new Error('Region is not bound yet');
    }

    return this.current;
  }
}

@Component({
  selector: 'slot-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class SlotHost {
  @ContentChild('body', {} as never)
  public body?: TemplateRef<object>;

  public slotHostAttributeGetters(): void {}
}

/**
 * Looking up a template by its attributes must leave unrelated directive getters untouched.
 * The host shares its selector with the private provider fixture and needs a distinct component ID.
 */
describe('ng-mocks-render:attribute-getters', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [
        MockComponent(SlotHost),
        RequiredRegionDirective,
        SlotDirective,
      ],
    });
  });

  it('finds an aliased input without reading the property named after its alias', () => {
    const fixture = MockRender(
      '<slot-host><ng-template #body slot region="header">BODY</ng-template></slot-host>',
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    const host = ngMocks.findInstance(fixture, SlotHost);
    expect(slot.name).toBe('header');
    expect(slot.aliasReads).toBe(0);

    expect(ngMocks.reveal(fixture, ['region', 'header'])).toBe(node);
    const body = ngMocks.findTemplateRef(fixture, [
      'region',
      'header',
    ]);
    expect(slot.aliasReads).toBe(0);
    ngMocks.render(host, body);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
  });

  it('reads the next alias while another getter needs its first binding', () => {
    const fixture = MockRender(
      '<ng-template requiredRegion slot [region]="label"></ng-template>',
      { label: 'bound' },
      false,
    );
    const node = ngMocks.reveal(fixture, RequiredRegionDirective);
    const required = node.injector.get(RequiredRegionDirective);
    expect(() => required.area).toThrow();
    expect(ngMocks.revealAll(fixture, ['region', ''])).toEqual([
      node,
    ]);
    expect(
      ngMocks.findTemplateRefs(fixture, ['region', '']).length,
    ).toBe(1);
    expect(ngMocks.revealAll(fixture, ['region', undefined])).toEqual(
      [],
    );

    fixture.detectChanges();
    expect(required.area).toBe('bound');
    expect(ngMocks.reveal(fixture, ['region', 'bound'])).toBe(node);
    expect(
      ngMocks.findTemplateRefs(fixture, ['region', 'bound']).length,
    ).toBe(1);
  });

  it('reads an input getter once for each attribute lookup', () => {
    const fixture = MockRender(
      '<slot-host><ng-template #body slot caption="title">BODY</ng-template></slot-host>',
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    // Framework setup can inspect the input before the lookup.
    const reads = slot.inputReads;
    expect(ngMocks.revealAll(fixture, ['caption', 'title'])).toEqual([
      node,
    ]);
    expect(slot.inputReads).toBe(reads + 1);
    const bodies = ngMocks.findTemplateRefs(fixture, [
      'caption',
      'title',
    ]);
    expect(bodies.length).toBe(1);
    expect(slot.inputReads).toBe(reads + 2);
  });

  it('reads an input once when a binding overrides a static attribute', () => {
    const fixture = MockRender(
      '<slot-host><ng-template #body slot caption="initial" [caption]="label">BODY</ng-template></slot-host>',
      { label: 'title' },
    );
    const slot = ngMocks
      .reveal(fixture, SlotDirective)
      .injector.get(SlotDirective);
    const reads = slot.inputReads;

    expect(
      ngMocks.revealAll(fixture, ['caption', 'missing']),
    ).toEqual([]);
    expect(slot.inputReads).toBe(reads + 1);
    expect(
      ngMocks.findTemplateRefs(fixture, ['caption', 'missing']),
    ).toEqual([]);
    expect(slot.inputReads).toBe(reads + 2);
  });

  it('ignores the inner element attributes on a structural template', () => {
    const fixture = MockRender('<div *slot caption="title"></div>');
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    const reads = slot.inputReads;

    // The shorthand puts only slot on the template. The caption stays on the div.
    expect(ngMocks.findTemplateRefs(fixture, ['slot']).length).toBe(
      1,
    );
    expect(ngMocks.revealAll(fixture, ['caption'])).toEqual([]);
    expect(
      ngMocks.findTemplateRefs(fixture, ['caption', '']),
    ).toEqual([]);
    expect(slot.inputReads).toBe(reads);
  });

  it('ignores a CSS class named after an unbound input alias', () => {
    const fixture = MockRender(
      '<slot-host><ng-template #body slot class="region" [caption]="label">BODY</ng-template></slot-host>',
      { label: 'title' },
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    expect(slot.name).toBe('');

    expect(
      ngMocks.reveal(fixture, ['region'], undefined),
    ).toBeUndefined();
    expect(ngMocks.findTemplateRefs(fixture, ['region', ''])).toEqual(
      [],
    );
    // The dynamic binding follows the CSS class in the template metadata.
    expect(ngMocks.reveal(fixture, ['caption', 'title'])).toBe(node);
  });

  it('matches a listener name when Angular selects a directive by it', () => {
    @Directive({
      selector: '[caption]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class CaptionDirective {}

    TestBed.configureTestingModule({
      declarations: [CaptionDirective],
    });
    const fixture = MockRender(
      '<div (caption)="observe()"></div><div></div>',
      { observe: () => undefined },
    );
    const node = ngMocks.find(fixture, 'div');

    expect(
      node.injector.get(CaptionDirective) instanceof CaptionDirective,
    ).toBe(true);
    expect(ngMocks.revealAll(fixture, ['caption'])).toEqual([node]);
  });

  it('keeps a bound input that shares its name with a listener', () => {
    const fixture = MockRender(
      '<div slot [caption]="label" (caption)="observe()"></div>',
      { observe: () => undefined, label: 'title' },
      false,
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    const reads = slot.inputReads;

    // The binding exists even before the first change detection writes its value.
    expect(ngMocks.reveal(fixture, ['caption'])).toBe(node);
    expect(ngMocks.reveal(fixture, ['caption', ''])).toBe(node);
    expect(slot.inputReads).toBe(reads + 1);
    fixture.detectChanges();

    expect(ngMocks.reveal(fixture, ['caption', 'title'])).toBe(node);
  });

  it('ignores a style value named after an unbound input without reading its getter', () => {
    const fixture = MockRender(
      '<slot-host><ng-template #body slot style="font: caption" region="header">BODY</ng-template></slot-host>',
    );
    const node = ngMocks.reveal(fixture, SlotDirective);
    const slot = node.injector.get(SlotDirective);
    const reads = slot.inputReads;

    expect(ngMocks.findTemplateRefs(fixture, ['caption'])).toEqual(
      [],
    );
    expect(ngMocks.revealAll(fixture, ['caption', ''])).toEqual([]);
    expect(slot.inputReads).toBe(reads);
    expect(ngMocks.reveal(fixture, ['region', 'header'])).toBe(node);
  });
});
