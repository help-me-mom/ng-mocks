import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

// we need to ensure that MockRender component provides correct access to the __ngContext__ property.
describe('issue-3811', () => {
  it('provides access to __ngContext__', () => {
    const fixture = MockRender('');
    const ngContext = (fixture.componentInstance as any)
      .__ngContext__;
    expect(ngContext).toBeDefined();
  });

  it('keeps the target view when copying another wrapper', () => {
    const render = MockRenderFactory('{{ value }}', ['value']);
    const source = render({ value: 'source' });
    const target = render({ value: 'target' });
    const context = Object.getOwnPropertyDescriptor(
      target.componentInstance,
      '__ngContext__',
    )!;

    ngMocks.stub(target.componentInstance, source.componentInstance);
    target.detectChanges();

    // Early Ivy reads this getter to find the view for change detection.
    expect(
      Object.getOwnPropertyDescriptor(
        target.componentInstance,
        '__ngContext__',
      )!.get,
    ).toBe(context.get);
    expect(ngMocks.formatText(target)).toBe('source');
  });

  it('copies wrapper parameters without exposing the view on a plain object', () => {
    const source = MockRender('{{ value }}', { value: 'source' });
    const target = { value: 'target' };

    ngMocks.stub(target, source.componentInstance);

    expect(target.value).toBe('source');
    expect('__ngContext__' in target).toBe(false);
    expect('__ngMocksOutput' in target).toBe(false);
  });

  it('keeps inherited view state out of a stub', () => {
    const source = MockRender('{{ value }}', { value: 'source' });
    const target = { value: 'target' };

    ngMocks.stub(target, Object.create(source.componentInstance));

    expect(target.value).toBe('source');
    expect('__ngContext__' in target).toBe(false);
    expect('__ngMocksOutput' in target).toBe(false);
    expect('__ngMocksSignalTarget' in target).toBe(false);
  });

  it('copies a parameter that shadows an internal prototype setter', () => {
    const source = MockRender('', {
      __ngMocksSignalTarget: 'source',
    });
    const target = { __ngMocksSignalTarget: 'target' };

    ngMocks.stub(target, source.componentInstance);

    expect(target.__ngMocksSignalTarget).toBe('source');
  });

  it('copies a service binding that replaces a wrapper field', () => {
    @Injectable()
    class TargetService {
      public __ngMocksOutput = 'source';
    }
    TestBed.configureTestingModule({ providers: [TargetService] });
    const source = MockRender(TargetService);
    const target = { __ngMocksOutput: 'target' };

    ngMocks.stub(target, source.componentInstance);

    expect(target.__ngMocksOutput).toBe('source');

    // Replacing a public getter must not make the field private again.
    ngMocks.stubMember(
      source.componentInstance,
      '__ngMocksOutput',
      () => 'local',
      'get',
    );
    const copy = { __ngMocksOutput: 'copy' };
    ngMocks.stub(copy, source.componentInstance);
    expect(copy.__ngMocksOutput).toBe('local');
    expect(target.__ngMocksOutput).toBe('source');
  });

  it('keeps queries private when reusing a wrapper as parameters', () => {
    const render = MockRenderFactory('{{ value }}', ['value']);
    const source = render({ value: 'source' });
    const copy = render(source.componentInstance);
    const target = { value: 'target' };

    ngMocks.stub(target, copy.componentInstance);

    expect(target.value).toBe('source');
    expect('__ngMocksSignalTarget' in target).toBe(false);
  });
});
