import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import {
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      multi: true,
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaComponent,
    },
  ],
  selector: 'cva-on-push-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ touches }}',
})
class CvaComponent implements ControlValueAccessor {
  public touches = 0;
  public onTouched: () => void = () => undefined;

  public registerOnChange() {}

  public registerOnTouched(callback: () => void) {
    this.onTouched = () => {
      this.touches += 1;
      callback();
    };
  }

  public writeValue() {}
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      multi: true,
      provide: NG_VALUE_ACCESSOR,
      useExisting: RendererCvaComponent,
    },
  ],
  selector: 'cva-renderer-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ touches }}',
})
class RendererCvaComponent
  implements ControlValueAccessor, OnDestroy
{
  public blurs = 0;
  public touches = 0;
  public onTouched: () => void = () => undefined;
  public removeBlur: () => void = () => undefined;

  public constructor(
    private readonly element: ElementRef,
    private readonly renderer: Renderer2,
  ) {}

  public registerOnChange() {}

  public registerOnTouched(callback: () => void): void {
    this.onTouched = () => {
      this.touches += 1;
      callback();
    };
    this.removeBlur();
    this.removeBlur = this.renderer.listen(
      this.element.nativeElement,
      'blur',
      () => {
        this.blurs += 1;
        this.onTouched();
      },
    );
  }

  public writeValue() {}

  public ngOnDestroy(): void {
    this.removeBlur();
  }
}

@Component({
  selector: 'target-on-push-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<cva-on-push-touch [formControl]="control"></cva-on-push-touch>',
})
class TargetComponent {
  public readonly control = new FormControl('initial');
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'parent-on-push-touch',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <cva-on-push-touch [formControl]="control"></cva-on-push-touch>
    <span>{{ control.value }} {{ control.touched }}</span>
  `,
})
class ParentComponent {
  public readonly control = new FormControl('initial', {
    updateOn: 'blur',
  });
}

describe('ng-mocks-touch:on-push-accessor', () => {
  it('renders the touch callback state on the next check', () => {
    TestBed.configureTestingModule({
      declarations: [CvaComponent, TargetComponent],
      imports: [ReactiveFormsModule],
    });
    const fixture = MockRender(TargetComponent);
    const control = fixture.point.componentInstance.control;
    const child = ngMocks.find(CvaComponent);
    expect(ngMocks.formatText(child)).toBe('0');

    // This accessor has no blur listener. Only the registered callback runs.
    ngMocks.touch(child);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(ngMocks.get(child, CvaComponent).touches).toBe(1);
    expect(ngMocks.formatText(child)).toBe('0');

    fixture.detectChanges();
    expect(ngMocks.formatText(child)).toBe('1');
  });

  it('uses the callback after the accessor removes its renderer listener', () => {
    TestBed.configureTestingModule({
      declarations: [RendererCvaComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender(
      '<cva-renderer-touch [formControl]="control"></cva-renderer-touch>',
      { control },
    );
    const child = ngMocks.find(RendererCvaComponent);
    const accessor = ngMocks.get(child, RendererCvaComponent);
    accessor.removeBlur();

    ngMocks.touch(child);

    expect(accessor.blurs).toBe(0);
    expect(accessor.touches).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('renders the touch callback state after a renderer blur listener runs', () => {
    TestBed.configureTestingModule({
      declarations: [RendererCvaComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<cva-renderer-touch [formControl]="control"></cva-renderer-touch>',
      { control },
    );
    const child = ngMocks.find(RendererCvaComponent);
    const accessor = ngMocks.get(child, RendererCvaComponent);
    expect(ngMocks.get(child, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(ngMocks.formatText(child)).toBe('0');
    expect(control.untouched).toBe(true);

    // Only the renderer listener records the blur before calling onTouched.
    ngMocks.touch(child);
    expect(accessor.blurs).toBe(1);
    expect(accessor.touches).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(ngMocks.formatText(child)).toBe('0');

    fixture.detectChanges();
    expect(ngMocks.formatText(child)).toBe('1');
  });

  it('renders the touched state of a mocked form binding on the next check', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(CvaComponent), ParentComponent],
      imports: [MockModule(ReactiveFormsModule)],
    });
    const fixture = MockRender(ParentComponent);
    const control = fixture.point.componentInstance.control;
    const state = ngMocks.find('span');
    expect(ngMocks.formatText(state)).toBe('initial false');

    ngMocks.touch(CvaComponent);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(ngMocks.formatText(state)).toBe('initial false');

    fixture.detectChanges();
    expect(ngMocks.formatText(state)).toBe('initial true');
  });

  it('renders a pending edit committed by the mock touch callback', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(CvaComponent), ParentComponent],
      imports: [ReactiveFormsModule],
    });
    const fixture = MockRender(ParentComponent);
    const control = fixture.point.componentInstance.control;
    const state = ngMocks.find('span');

    // Finish the change check so it cannot hide a missing touch notification.
    ngMocks.change(CvaComponent, 'updated');
    fixture.detectChanges();
    expect(control.value).toBe('initial');
    expect(ngMocks.formatText(state)).toBe('initial false');

    ngMocks.touch(CvaComponent);
    expect(control.touched).toBe(true);
    expect(control.value).toBe('updated');
    expect(ngMocks.formatText(state)).toBe('initial false');

    fixture.detectChanges();
    expect(ngMocks.formatText(state)).toBe('updated true');
  });
});
