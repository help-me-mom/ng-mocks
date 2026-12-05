import { Component, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent } from 'ng-mocks';

@Component({ selector: 'companion-default-15736', template: '' })
class CompanionComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736:standalone default', () => {
  it('uses the Angular 19 standalone default before resolving the template', async () => {
    await TestBed.compileComponents();
    class DefaultComponent {}
    Component({ templateUrl: 'default-15736.html' })(
      DefaultComponent,
    );
    // An additional DI annotation leaves the component's standalone default intact.
    Injectable()(DefaultComponent);

    let message = '';
    try {
      TestBed.configureTestingModule({
        imports: [MockComponent(CompanionComponent)],
        declarations: [DefaultComponent],
      });
    } catch (error) {
      message = (error as Error).message;
    }
    TestBed.resetTestingModule();
    expect(message).toContain(DefaultComponent.name);
    expect(message).toContain('standalone');
    expect(message).toContain('"imports"');
  });
});
