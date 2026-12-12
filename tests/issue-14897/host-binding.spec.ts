import {
  Component,
  Directive,
  HostBinding,
  input,
  isSignal,
  reflectComponentType,
} from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class BaseDirective {
  @HostBinding('attr.data-label') public label: unknown;
}

@Component({
  selector: 'target-14897-host-binding',
  standalone: true,
  template: '',
})
class TargetComponent extends BaseDirective {
  public override readonly label = input('');
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14897
describe('issue-14897:host-binding', () => {
  if (!reflectComponentType(TargetComponent)?.inputs.length) {
    it('needs compiled signal input metadata', () => {
      expect(
        reflectComponentType(TargetComponent)?.inputs.length,
      ).toBe(0);
    });

    return;
  }

  it('binds a real signal on a field with inherited host metadata', async () => {
    await MockBuilder(TargetComponent);
    const fixture = MockRender(
      '<target-14897-host-binding [label]="text"></target-14897-host-binding>',
      { text: 'first' },
    );
    const target = ngMocks.findInstance(fixture, TargetComponent);
    expect(isSignal(target.label)).toBe(true);
    expect(target.label()).toBe('first');
  });

  it('preserves the mock signal and suppresses inherited host effects', async () => {
    await MockBuilder().mock(TargetComponent);
    const fixture = MockRender(
      '<target-14897-host-binding [label]="text"></target-14897-host-binding>',
      { text: 'first' },
    );
    const target = ngMocks.findInstance(fixture, TargetComponent);
    const signal = target.label;
    expect(isMockOf(target, TargetComponent)).toBe(true);
    expect(isSignal(signal)).toBe(true);
    expect(signal()).toBe('first');
    expect(fixture.point.nativeElement.dataset.label).toBeUndefined();

    fixture.componentInstance.text = 'next';
    fixture.detectChanges();
    expect(target.label).toBe(signal);
    expect(signal()).toBe('next');
  });
});
