import { Component, Directive, model, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  form,
  FormField,
  FormValueControl,
} from '@angular/forms/signals';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: '[editor]' })
class EditorDirective implements FormValueControl<string> {
  public readonly value = model('');
}

@Component({
  imports: [EditorDirective, FormField],
  template:
    '<ng-container #group editor [formField]="fields.name"></ng-container>',
})
class TargetComponent {
  public readonly data = signal({ name: 'initial' });
  public readonly fields = form(this.data);
}

describe('ng-mocks-change:container signal', () => {
  it('updates the mocked field without a DOM input', () => {
    TestBed.overrideComponent(TargetComponent, {
      remove: { imports: [FormField] },
      add: { imports: [MockDirective(FormField)] },
    });
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const fixture = MockRender(TargetComponent);
    const target = fixture.point.componentInstance;
    const group = ngMocks.reveal(fixture, '#group');

    ngMocks.change(group, 'next');
    expect(target.data().name).toBe('next');
    expect(target.fields.name().dirty()).toBe(true);
    ngMocks.touch(group);
    expect(target.fields.name().touched()).toBe(true);
  });
});
