import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class Host {
  @Input('original') public value = '';
  @Output('originalChange') public changed =
    new EventEmitter<string>();
}

@Directive({
  selector: '[hostOwner]',
  standalone: true,
  hostDirectives: [
    {
      directive: Host,
      inputs: ['original: exposed'],
      outputs: ['originalChange: exposedChange'],
    },
  ],
})
class Owner {}

describe('ng-mocks-input:host-overrides', () => {
  it('resolves new exposures for the real owner', () => {
    TestBed.configureTestingModule({
      imports: [Owner],
    }).overrideDirective(Owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });

    const el = ngMocks.find(
      MockRender('<div hostOwner renamed="bound"></div>'),
      'div',
    );
    const host = ngMocks.get(el, Host);
    expect(host.value).toBe('bound');
    expect(ngMocks.input(el, 'renamed', null)).toBe('bound');
    expect(ngMocks.output(el, 'renamedChange', null)).toBe(
      host.changed,
    );
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
  });

  it('resolves new exposures for the generated owner', () => {
    const owner = MockDirective(Owner);
    TestBed.configureTestingModule({
      imports: [owner],
    }).overrideDirective(owner, {
      set: {
        hostDirectives: [
          {
            directive: Host,
            inputs: ['original: renamed'],
            outputs: ['originalChange: renamedChange'],
          },
        ],
      },
    });

    const el = ngMocks.find(
      MockRender('<div hostOwner renamed="bound"></div>'),
      'div',
    );
    const host = ngMocks.get(el, Host);
    expect(host.value).toBe('bound');
    expect(ngMocks.input(el, 'renamed', null)).toBe('bound');
    expect(ngMocks.output(el, 'renamedChange', null)).toBe(
      host.changed,
    );
    expect(ngMocks.input(el, 'exposed', null)).toBeNull();
    expect(ngMocks.output(el, 'exposedChange', null)).toBeNull();
  });
});
