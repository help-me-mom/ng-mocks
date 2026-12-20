/* eslint-disable unicorn/prefer-add-event-listener -- These cases exercise DOM event properties directly. */

import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgControl } from '@angular/forms';

import { installViewEngineAccessors } from './ng-mocks-form-declarations';
import { hasEventProperty } from './ng-mocks-form-events';

/**
 * View Engine creates multi providers together and can delay node creation.
 * Keep the selected accessor's handler and use the injected element to
 * distinguish a lazy observer shared by multiple views.
 */
describe('ng-mocks-form-declarations:View Engine', () => {
  it('keeps an event assigned by a selected member of a multi provider', () => {
    // View Engine resolves the whole list with one factory.
    const input = document.createElement('input');
    const accessor = { changes: 0 };
    const factory = {
      token: 'parts',
      value: (element: ElementRef<HTMLInputElement>) => {
        element.nativeElement.oninput = () => {
          accessor.changes += 1;
        };
        return [{}, accessor];
      },
    };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      parts: { parent: elDef, flags: 1024, provider: factory },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const node = Object.create(prototype);
    node._debugContext = { elDef };
    node.nativeElement = input;

    const values = factory.value(new ElementRef(input));
    expect(values[1]).toBe(accessor);
    expect(hasEventProperty(input, 'input', accessor)).toBe(true);
    expect(hasEventProperty(input, 'input', {})).toBe(false);
    input.dispatchEvent(new Event('input'));
    expect(accessor.changes).toBe(1);
  });

  it('uses the injected element when a lazy observer is shared between views', () => {
    // The root compiler uses Ivy. Reproduce the View Engine service record
    // from the repeated controls in tests/ng-mocks-change/property-observer.
    class Preview {
      public edits = 0;

      public constructor(element: ElementRef<HTMLInputElement>) {
        element.nativeElement.oninput = () => {
          this.edits += 1;
        };
      }
    }

    const service = { token: Preview, value: Preview };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      service: {
        parent: elDef,
        flags: 512 | 4096,
        provider: service,
      },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const first = Object.create(prototype);
    first._debugContext = { elDef };
    first.nativeElement = document.createElement('input');
    const second = document.createElement('input');

    const observer = new service.value(new ElementRef(second));
    expect(hasEventProperty(second, 'input', observer)).toBe(true);
    expect(hasEventProperty(second, 'input', {})).toBe(false);
    expect(first.nativeElement.oninput).toBeFalsy();
    second.dispatchEvent(new Event('input'));
    expect(observer.edits).toBe(1);
    TestBed.resetTestingModule();
    expect(service.value).toBe(Preview);
  });
});
