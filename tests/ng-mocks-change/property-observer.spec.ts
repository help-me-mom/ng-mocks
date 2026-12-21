/* eslint-disable unicorn/prefer-add-event-listener -- These cases exercise DOM event properties directly. */

import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Directive,
  ElementRef,
  Injectable,
  Input,
  OnInit,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorDirective,
      multi: true,
    },
  ],
  selector: 'input[editorControl]',
  ['standalone' as never]: false,
})
class EditorDirective implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public value = '';

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.value = value;
  }
}

@Directive({
  selector: 'input[observe]',
  ['standalone' as never]: false,
})
class ObserverDirective {
  public edits = 0;
  public blurs = 0;

  public constructor(element: ElementRef) {
    const input: HTMLInputElement = element.nativeElement;
    input.oninput = () => {
      this.edits += 1;
    };
    input.onblur = () => {
      this.blurs += 1;
    };
  }
}

/**
 * A sibling directive or local service can assign oninput or onblur on the same host.
 * Check both injection directions. A sibling can receive the selected accessor,
 * or the accessor can receive an unrelated observer. Keep repeated views independent.
 */
describe('ng-mocks-change:event property observer', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective, ObserverDirective],
      imports: [ReactiveFormsModule],
    });
  });

  it('distinguishes a sibling input observer from the selected accessor', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input editorControl observe [formControl]="control" />',
      { control },
    );
    const observer = ngMocks.findInstance(ObserverDirective);

    ngMocks.change('input', 'next');
    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(observer.edits).toBe(0);
    ngMocks.trigger('input', 'input');
    expect(observer.edits).toBe(1);
  });

  it('distinguishes a sibling blur observer from the selected accessor', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input observe editorControl [formControl]="control" />',
      { control },
    );
    const observer = ngMocks.findInstance(ObserverDirective);

    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(observer.blurs).toBe(0);
    ngMocks.trigger('input', 'blur');
    expect(observer.blurs).toBe(1);
  });

  it('dispatches when a new handler replaces the observer after setup', () => {
    const control = new FormControl('initial');
    MockRender(
      '<input editorControl observe [formControl]="control" />',
      { control },
    );
    const editor = ngMocks.findInstance(EditorDirective);
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.oninput = () => editor.onChange(input.value.trim());

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    expect(ngMocks.findInstance(ObserverDirective).edits).toBe(0);
  });

  it('distinguishes a sibling observer enabled by an input binding', () => {
    @Directive({
      selector: 'input[previewOn]',
      ['standalone' as never]: false,
    })
    class PreviewDirective {
      public edits = 0;
      public blurs = 0;

      public constructor(private readonly element: ElementRef) {}

      @Input('previewOn')
      public set enabled(value: boolean) {
        if (value) {
          const input: HTMLInputElement = this.element.nativeElement;
          input.oninput = () => {
            this.edits += 1;
          };
          input.onblur = () => {
            this.blurs += 1;
          };
        }
      }
    }

    TestBed.configureTestingModule({
      declarations: [PreviewDirective],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<input editorControl [previewOn]="preview" [formControl]="control" />',
      { control, preview: false },
    );
    fixture.componentInstance.preview = true;
    fixture.detectChanges();
    const observer = ngMocks.findInstance(PreviewDirective);

    ngMocks.change('input', 'next');
    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(false);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(observer.edits).toBe(0);
    expect(observer.blurs).toBe(0);
    ngMocks.trigger('input', 'input');
    ngMocks.trigger('input', 'blur');
    expect(observer.edits).toBe(1);
    expect(observer.blurs).toBe(1);
  });

  it('distinguishes a sibling observer installed during initialization', () => {
    @Directive({
      selector: 'input[previewInit]',
      ['standalone' as never]: false,
    })
    class PreviewInitDirective implements OnInit, AfterViewInit {
      public edits = 0;
      public blurs = 0;
      private readonly input: HTMLInputElement;

      public constructor(element: ElementRef) {
        this.input = element.nativeElement;
      }

      public ngOnInit(): void {
        this.input.oninput = () => {
          this.edits += 1;
        };
      }

      public ngAfterViewInit(): void {
        this.input.onblur = () => {
          this.blurs += 1;
        };
      }
    }

    TestBed.configureTestingModule({
      declarations: [PreviewInitDirective],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input editorControl previewInit [formControl]="control" />',
      { control },
    );
    const observer = ngMocks.findInstance(PreviewInitDirective);

    ngMocks.change('input', 'next');
    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(false);
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
    expect(observer.edits).toBe(0);
    expect(observer.blurs).toBe(0);
    ngMocks.trigger('input', 'input');
    ngMocks.trigger('input', 'blur');
    expect(observer.edits).toBe(1);
    expect(observer.blurs).toBe(1);
  });
});

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: TrimmingDirective,
      multi: true,
    },
  ],
  selector: 'input[trimControl]',
  ['standalone' as never]: false,
})
class TrimmingDirective extends EditorDirective {
  public constructor(element: ElementRef) {
    super();
    const input: HTMLInputElement = element.nativeElement;
    input.oninput = () => this.onChange(input.value.trim());
    input.onblur = () => this.onTouched();
  }
}

@Directive({
  selector: 'input[preview]',
  ['standalone' as never]: false,
})
class PreviewDirective {
  public constructor(public readonly editor: TrimmingDirective) {}
}

describe('ng-mocks-change:accessor event properties', () => {
  it('uses the handlers installed by an accessor injected into a sibling', () => {
    TestBed.configureTestingModule({
      declarations: [PreviewDirective, TrimmingDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender(
      '<input preview trimControl [formControl]="control" />',
      { control },
    );
    const preview = ngMocks.findInstance(PreviewDirective);
    expect(preview.editor).toBe(
      ngMocks.findInstance(TrimmingDirective),
    );

    ngMocks.change('input', ' next ');
    expect(control.value).toBe('next');
    ngMocks.touch('input');
    expect(control.touched).toBe(true);
  });
});

@Injectable()
class PreviewService {
  public edits = 0;
  public blurs = 0;

  public constructor(element: ElementRef) {
    const input: HTMLInputElement = element.nativeElement;
    input.oninput = () => {
      this.edits += 1;
    };
    input.onblur = () => {
      this.blurs += 1;
    };
  }
}

describe('ng-mocks-change:local service event properties', () => {
  it('distinguishes an injected observer from the selected accessor', () => {
    @Directive({
      providers: [
        PreviewService,
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: ServiceDirective,
          multi: true,
        },
      ],
      selector: 'input[serviceControl]',
      ['standalone' as never]: false,
    })
    class ServiceDirective extends EditorDirective {
      public constructor(public readonly observer: PreviewService) {
        super();
      }
    }

    TestBed.configureTestingModule({
      declarations: [ServiceDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    MockRender('<input serviceControl [formControl]="control" />', {
      control,
    });
    const observer = ngMocks.findInstance(ServiceDirective).observer;

    ngMocks.change('input', 'next');
    ngMocks.touch('input');
    expect(control.value).toBe('next');
    expect(control.touched).toBe(true);
    expect(observer.edits).toBe(0);
    expect(observer.blurs).toBe(0);
  });

  it('keeps observers from local factories separate across repeated controls', () => {
    @Directive({
      providers: [
        {
          provide: PreviewService,
          useFactory: (element: ElementRef) =>
            new PreviewService(element),
          deps: [ElementRef],
        },
        {
          provide: NG_VALUE_ACCESSOR,
          useExisting: FactoryDirective,
          multi: true,
        },
      ],
      selector: 'input[factoryControl]',
      ['standalone' as never]: false,
    })
    class FactoryDirective extends EditorDirective {
      public constructor(public readonly observer: PreviewService) {
        super();
      }
    }

    TestBed.configureTestingModule({
      declarations: [FactoryDirective],
      imports: [CommonModule, ReactiveFormsModule],
    });
    const controls = [
      new FormControl('first'),
      new FormControl('second'),
    ];
    MockRender(
      '<input *ngFor="let control of controls" factoryControl [formControl]="control" />',
      { controls },
    );
    const elements = ngMocks.findAll(FactoryDirective);
    const first = ngMocks.get(elements[0], FactoryDirective).observer;
    const second = ngMocks.get(
      elements[1],
      FactoryDirective,
    ).observer;
    expect(first).not.toBe(second);

    ngMocks.change(elements[1], 'updated');
    expect(controls[0].value).toBe('first');
    expect(controls[1].value).toBe('updated');
    expect(second.edits).toBe(0);
    ngMocks.trigger(elements[1], 'input');
    expect(second.edits).toBe(1);
    expect(first.edits).toBe(0);
  });
});
