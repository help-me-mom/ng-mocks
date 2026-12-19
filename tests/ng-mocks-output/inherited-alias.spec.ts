import { Component, EventEmitter, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'base-editor',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class BaseComponent {
  @Output('saved') public readonly baseSaved =
    new EventEmitter<string>();
  @Output('closed') public readonly editorClosed =
    new EventEmitter<void>();
}

@Component({
  selector: 'real-editor',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class RealComponent extends BaseComponent {
  @Output('saved') public readonly childSaved =
    new EventEmitter<string>();
}

describe('ng-mocks-output:inherited alias', () => {
  // Angular 9–11 also run View Engine. Ivy selects one field per alias.
  if (!('ɵcmp' in RealComponent)) {
    it('needs Ivy component metadata', () => {
      expect('ɵcmp' in RealComponent).toBe(false);
    });

    return;
  }

  it('binds the shared output alias to the real child emitter', () => {
    TestBed.configureTestingModule({ declarations: [RealComponent] });
    const events: string[] = [];
    MockRender(
      '<real-editor (saved)="events.push($event)"></real-editor>',
      {
        events,
      },
    );
    const el = ngMocks.find(RealComponent);
    const target = el.componentInstance;

    // Use the template listener to identify the emitter Angular selected.
    target.baseSaved.emit('base');
    target.childSaved.emit('child');
    expect(events).toEqual(['child']);
    expect(ngMocks.output(el, 'saved')).toBe(target.childSaved);
  });

  it('uses the child emitter when a subclass of a mock reuses the alias', () => {
    const Base = MockComponent(BaseComponent);
    @Component({
      selector: 'custom-editor',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
    })
    class CustomComponent extends Base {
      @Output('saved') public readonly childSaved =
        new EventEmitter<string>();
    }

    TestBed.configureTestingModule({
      declarations: [CustomComponent],
    });
    const events: string[] = [];
    MockRender(
      `<custom-editor (saved)="events.push($event)"
        (closed)="events.push('closed')"></custom-editor>`,
      { events },
    );
    const el = ngMocks.find<CustomComponent>('custom-editor');
    const target = el.componentInstance;

    target.baseSaved.emit('base');
    target.childSaved.emit('child');
    expect(events).toEqual(['child']);

    // The base mock still owns the other output.
    ngMocks.output<void>(el, 'closed').emit();
    const saved = ngMocks.output<string>(el, 'saved');
    saved.emit('helper');
    expect(events).toEqual(['child', 'closed', 'helper']);
    expect(saved).toBe(target.childSaved);
  });
});
