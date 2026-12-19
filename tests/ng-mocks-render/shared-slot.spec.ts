import {
  Component,
  ContentChild,
  Directive,
  forwardRef,
  InjectionToken,
  Input,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

const SLOT = new InjectionToken<TemplateRef<object>>('slot');

@Directive({
  selector: '[slotTemplate]',
  standalone: true,
  providers: [
    {
      provide: SLOT,
      deps: [forwardRef(() => SlotDirective)],
      useFactory: (slot: SlotDirective) => slot.slotTemplate,
    },
  ],
})
class SlotDirective {
  @Input() public slotTemplate?: TemplateRef<object>;
}

@Component({
  selector: 'single-slot',
  standalone: true,
  template: '',
})
class HostComponent {
  @ContentChild('panel') public panel!: TemplateRef<object>;
  @ContentChild(SLOT) public slot!: TemplateRef<object>;
}

describe('ng-mocks-render:shared slot', () => {
  it('distinguishes a template from an external template supplied at the same slot', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(HostComponent), SlotDirective],
    });
    const fixture = MockRender(
      '<ng-template #body>BODY</ng-template><single-slot><ng-template #panel [slotTemplate]="body">PANEL</ng-template></single-slot>',
    );
    const host = ngMocks.findInstance(fixture, HostComponent);
    const body = ngMocks.findTemplateRef(fixture, 'body');
    const panel = ngMocks.findTemplateRef(fixture, 'panel');
    ngMocks.render(host, panel);
    ngMocks.hide(host, body);
    expect(ngMocks.formatText(fixture)).toBe('PANEL');

    ngMocks.render(host, body);
    ngMocks.hide(host, panel);
    expect(ngMocks.formatText(fixture)).toBe('BODY');
    ngMocks.hide(host);
    expect(ngMocks.formatText(fixture)).toBe('');
  });
});
