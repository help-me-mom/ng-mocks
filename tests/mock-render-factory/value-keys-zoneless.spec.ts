import {
  ChangeDetectionStrategy,
  Component,
  Input,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'target-mock-render-factory-value-keys-zoneless',
  standalone: false,
  template: '{{ selected() }}|{{ unselected() }}|{{ callbackValue }}',
})
class TargetComponent {
  @Input() public selected!: () => string;
  @Input() public unselected!: () => string;
  @Input() public callbackValue?: string;
}

describe('mock-render-factory:value-keys-zoneless', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
      providers: [provideZonelessChangeDetection()],
    });
  });

  it('preserves the getter and earlier copies when scheduling a renamed pair', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory('{{ action() }}', ['action']);
    source.configureTestBed();
    render.configureTestBed();
    const first = source({ read: () => 'source' });
    const pair = Object.getOwnPropertyDescriptor(
      first.componentInstance,
      'read',
    )!;
    const target = { action: () => 'target' };
    ngMocks.stubMember(target, 'action', pair.get!, 'get');
    ngMocks.stubMember(target, 'action', pair.set!, 'set');
    const copy = ngMocks.stub({ action: () => 'copy' }, target);

    const second = render(target);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('source');
    expect(ngMocks.stub(target, 'action', 'get')).toBe(pair.get);
    target.action = () => 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('updated');

    // Only the rendered parameter receives a scheduled setter.
    ngMocks.stubMember(copy, 'action', () => 'replacement');
    expect(target.action()).toBe('replacement');
    expect(first.componentInstance.read()).toBe('replacement');
  });

  it('retrieves a callable stub installed before copying a scheduled parameter', async () => {
    const source = { selected: () => 'initial' };
    const selected = () => 'stubbed';
    ngMocks.stubMember(source, 'selected', selected);
    const factory = MockRenderFactory(
      '{{ selected() }}',
      ['selected'],
      {
        valueKeys: ['selected'],
      },
    );
    const first = factory(source);
    const copy = ngMocks.stub({ selected: () => 'copy' }, source);
    const second = factory(copy);
    await second.whenStable();

    expect(ngMocks.stub(second.componentInstance, 'selected')).toBe(
      selected,
    );
    expect(source.selected).toBe(selected);
    expect(ngMocks.formatText(second)).toBe('stubbed');

    copy.selected = () => 'updated';
    await first.whenStable();
    expect(ngMocks.formatText(first)).toBe('updated');
  });

  it('retrieves a callable stub written through a live copy on the original parameter', async () => {
    const source = { selected: () => 'initial' };
    const copy = { selected: () => 'copy' };
    const factory = MockRenderFactory(
      '{{ selected() }}',
      ['selected'],
      {
        valueKeys: ['selected'],
      },
    );
    const first = factory(source);
    const second = factory(copy);
    ngMocks.stub(copy, source);
    const selected = () => 'stubbed';
    ngMocks.stub(second.componentInstance, { selected });
    await first.whenStable();

    expect(ngMocks.formatText(first)).toBe('stubbed');
    expect(ngMocks.stub(source, 'selected')).toBe(selected);
    expect(copy.selected).toBe(selected);

    // Copying another binding with the same function must discard the previous stub.
    const other = { selected };
    factory(other);
    ngMocks.stub(copy, other);
    expect(ngMocks.stub(copy, 'selected')).not.toBe(selected);
    expect(ngMocks.stub(other, 'selected')).toBe(copy.selected);
    expect(source.selected).toBe(selected);
  });

  it('retrieves a callable stub through either name of a copied parameter', () => {
    const source = { selected: () => 'initial' };
    const target = { alias: () => 'copy' };
    const factory = MockRenderFactory('', ['selected']);
    const fixture = factory(source);
    const binding = Object.getOwnPropertyDescriptor(
      source,
      'selected',
    )!;
    ngMocks.stubMember(target, 'alias', binding.get!, 'get');
    ngMocks.stubMember(target, 'alias', binding.set!, 'set');

    const selected = () => 'stubbed';
    ngMocks.stubMember(source, 'selected', selected);
    expect(ngMocks.stub(target, 'alias')).toBe(selected);
    expect(source.selected).toBe(selected);

    // Both names still access the same callable after the fixture is gone.
    fixture.destroy();
    const replacement = () => 'updated';
    ngMocks.stubMember(target, 'alias', replacement);
    expect(ngMocks.stub(source, 'selected')).toBe(replacement);
    expect(target.alias).toBe(replacement);
  });

  it('keeps the callable stub that makes a read-only parameter writable', async () => {
    const params = { selected: () => 'initial' };
    Object.defineProperty(params, 'selected', { writable: false });
    const factory = MockRenderFactory(
      '{{ selected() }}',
      ['selected'],
      {
        valueKeys: ['selected'],
      },
    );
    const fixture = factory(params);
    await fixture.whenStable();

    // Installing the stub also starts observing this parameter.
    const selected = () => 'stubbed';
    ngMocks.stubMember(params, 'selected', selected);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('stubbed');
    expect(ngMocks.stub(fixture.componentInstance, 'selected')).toBe(
      selected,
    );
    expect(params.selected).toBe(selected);
  });

  it('forwards a callable value stub through the scheduled parameter setter', async () => {
    let current = () => 'initial';
    const params = {
      get selected() {
        return current;
      },
      set selected(next: () => string) {
        current = next;
      },
    };
    const factory = MockRenderFactory(
      '{{ selected() }}',
      ['selected'],
      {
        valueKeys: ['selected'],
      },
    );
    const fixture = factory(params);
    await fixture.whenStable();

    const selected = () => 'stubbed';
    ngMocks.stubMember(
      fixture.componentInstance,
      'selected',
      selected,
    );
    await fixture.whenStable();
    expect(params.selected).toBe(selected);
    expect(ngMocks.formatText(fixture)).toBe('stubbed');

    params.selected = () => 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('forwards a callable partial stub through the scheduled parameter setter', async () => {
    let current = () => 'initial';
    const params = {
      get selected() {
        return current;
      },
      set selected(next: () => string) {
        current = next;
      },
    };
    const factory = MockRenderFactory(
      '{{ selected() }}',
      ['selected'],
      {
        valueKeys: ['selected'],
      },
    );
    const fixture = factory(params);
    await fixture.whenStable();

    const selected = () => 'stubbed';
    ngMocks.stub(fixture.componentInstance, { selected });
    await fixture.whenStable();
    expect(params.selected).toBe(selected);
    expect(ngMocks.formatText(fixture)).toBe('stubbed');

    params.selected = () => 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('preserves callable values without extending the selected scheduling keys', async () => {
    let receiver: unknown;
    const selected = () => 'selected:initial';
    const unselected = () => 'unselected:initial';
    const params = {
      selected,
      unselected,
      callback() {
        receiver = this;

        return this.selected();
      },
    };
    const options = {
      configureTestBed: false,
      valueKeys: ['selected', 'unselected'],
    };
    const factory = MockRenderFactory(
      `
        <target-mock-render-factory-value-keys-zoneless
          [selected]="selected"
          [unselected]="unselected"
          [callbackValue]="callback()"
        ></target-mock-render-factory-value-keys-zoneless>
      `,
      ['selected'],
      options,
    );
    factory.configureTestBed();
    const fixture = factory(params);
    await fixture.whenStable();
    const callback = fixture.componentInstance.callback;

    expect(fixture.componentInstance.selected).toBe(selected);
    expect(fixture.componentInstance.unselected).toBe(unselected);
    expect(ngMocks.input(fixture.point, 'selected')).toBe(selected);
    expect(ngMocks.input(fixture.point, 'unselected')).toBe(
      unselected,
    );
    expect(callback).not.toBe(params.callback);
    expect(fixture.componentInstance.callback).toBe(callback);
    expect(receiver).toBe(params);
    expect(ngMocks.formatText(fixture)).toEqual(
      'selected:initial|unselected:initial|selected:initial',
    );

    params.selected = () => 'selected:params';
    await fixture.whenStable();

    expect(fixture.componentInstance.selected).toBe(params.selected);
    expect(ngMocks.input(fixture.point, 'selected')).toBe(
      params.selected,
    );
    expect(fixture.componentInstance.callback).toBe(callback);
    expect(receiver).toBe(params);
    expect(ngMocks.formatText(fixture)).toEqual(
      'selected:params|unselected:initial|selected:params',
    );

    const replacement = () => 'selected:wrapper';
    fixture.componentInstance.selected = replacement;
    await fixture.whenStable();

    expect(params.selected).toBe(replacement);
    expect(fixture.componentInstance.selected).toBe(replacement);
    expect(ngMocks.input(fixture.point, 'selected')).toBe(
      replacement,
    );
    expect(fixture.componentInstance.callback).toBe(callback);
    expect(receiver).toBe(params);
    expect(ngMocks.formatText(fixture)).toEqual(
      'selected:wrapper|unselected:initial|selected:wrapper',
    );

    params.unselected = () => 'unselected:params';
    await fixture.whenStable();

    expect(fixture.componentInstance.unselected).toBe(
      params.unselected,
    );
    expect(ngMocks.input(fixture.point, 'unselected')).toBe(
      unselected,
    );
    expect(ngMocks.formatText(fixture)).toEqual(
      'selected:wrapper|unselected:initial|selected:wrapper',
    );

    fixture.detectChanges();

    expect(ngMocks.input(fixture.point, 'unselected')).toBe(
      params.unselected,
    );
    expect(fixture.componentInstance.callback).toBe(callback);
    expect(receiver).toBe(params);
    expect(ngMocks.formatText(fixture)).toEqual(
      'selected:wrapper|unselected:params|selected:wrapper',
    );
  });
});
