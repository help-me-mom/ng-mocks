import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:click-controls', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
    }),
  );

  it('matches a native summary click and respects cancellation', () => {
    MockRender('<details><summary>More</summary></details>');
    const details =
      ngMocks.find<HTMLElement>('details').nativeElement;
    const summary =
      ngMocks.find<HTMLElement>('summary').nativeElement;

    // Older DOM runners can lack native disclosure behavior.
    summary.click();
    const nativeOpen = details.hasAttribute('open');
    details.removeAttribute('open');
    const cancel = (event: Event) => event.preventDefault();
    summary.addEventListener('click', cancel);
    ngMocks.click(summary);
    expect(details.hasAttribute('open')).toBe(false);

    summary.removeEventListener('click', cancel);
    ngMocks.click(summary);
    expect(details.hasAttribute('open')).toBe(nativeOpen);
  });

  it('matches a native click on content inside a summary', () => {
    MockRender(
      '<details><summary><span>More</span></summary></details>',
    );
    const details =
      ngMocks.find<HTMLElement>('details').nativeElement;
    const span = ngMocks.find<HTMLElement>('span').nativeElement;

    span.click();
    const nativeOpen = details.hasAttribute('open');
    details.removeAttribute('open');
    ngMocks.trigger(span, 'click');
    expect(details.hasAttribute('open')).toBe(nativeOpen);
  });

  it('toggles a checkbox and updates its form control once per click', () => {
    const control = new FormControl(false);
    MockRender('<input type="checkbox" [formControl]="control" />', {
      control,
    });
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const values: Array<boolean | null> = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value),
    );

    ngMocks.click('input');
    expect(input.checked).toBe(true);
    expect(control.value).toBe(true);
    expect(control.dirty).toBe(true);
    expect(control.untouched).toBe(true);

    ngMocks.trigger(input, 'click');
    subscription.unsubscribe();
    expect(input.checked).toBe(false);
    expect(values).toEqual([true, false]);
  });

  it('selects a typed radio option without repeating the change', () => {
    const control = new FormControl(1);
    MockRender(
      `
        <input type="radio" name="choice" [value]="1" [formControl]="control" />
        <input type="radio" name="choice" [value]="2" [formControl]="control" />
      `,
      { control },
    );
    const [first, second] = ngMocks.findAll('input');
    const values: Array<number | null> = [];
    const subscription = control.valueChanges.subscribe(value =>
      values.push(value),
    );

    expect(first.nativeElement.checked).toBe(true);
    ngMocks.click(second);
    ngMocks.click(second);
    subscription.unsubscribe();

    expect(first.nativeElement.checked).toBe(false);
    expect(second.nativeElement.checked).toBe(true);
    expect(control.value).toBe(2);
    expect(values).toEqual([2]);
  });

  it('restores the checkbox when a click listener prevents the default action', () => {
    MockRender('<input type="checkbox" />');
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const states: boolean[] = [];
    input.addEventListener('click', (event: Event) => {
      // The browser toggles the checkbox before the click listener runs.
      states.push(input.checked);
      event.preventDefault();
    });
    input.addEventListener('change', () =>
      states.push(input.checked),
    );

    ngMocks.click(input);

    expect(states).toEqual([true]);
    expect(input.checked).toBe(false);
  });

  it('lets the browser forward a label click to the associated checkbox', () => {
    MockRender(
      '<label for="choice">Choose</label><input id="choice" type="checkbox" />',
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const changes: boolean[] = [];
    input.addEventListener('change', () =>
      changes.push(input.checked),
    );

    ngMocks.click('label');
    expect(changes).toEqual([true]);

    input.disabled = true;
    ngMocks.click('label');
    expect(changes).toEqual([true]);
  });

  it('forwards a label click to a text input unless the click is canceled', () => {
    MockRender('<label for="name">Name</label><input id="name" />');
    const label =
      ngMocks.find<HTMLLabelElement>('label').nativeElement;
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let clicks = 0;
    input.addEventListener('click', () => {
      clicks += 1;
    });
    const cancel = (event: Event) => event.preventDefault();
    label.addEventListener('click', cancel);

    ngMocks.click(label);
    expect(clicks).toBe(0);

    label.removeEventListener('click', cancel);
    ngMocks.click(label);
    expect(clicks).toBe(1);
  });

  it('forwards a wrapping label click only while the button is enabled', () => {
    MockRender(
      '<label>Action<button type="button">Run</button></label>',
    );
    const button =
      ngMocks.find<HTMLButtonElement>('button').nativeElement;
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
    });

    ngMocks.trigger('label', 'click');
    expect(clicks).toBe(1);

    button.disabled = true;
    ngMocks.trigger('label', 'click');
    expect(clicks).toBe(1);
  });

  it('delivers an ordinary click to a label without a control', () => {
    MockRender('<label>Choose</label>');
    const label =
      ngMocks.find<HTMLLabelElement>('label').nativeElement;
    const clicks: Event[] = [];
    label.addEventListener('click', (event: Event) =>
      clicks.push(event),
    );

    ngMocks.click(label);
    expect(clicks.length).toBe(1);
    expect(clicks[0].target).toBe(label);
  });

  it('activates a checkbox without a constructible MouseEvent', () => {
    MockRender('<input type="checkbox" />');
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const descriptor = Object.getOwnPropertyDescriptor(
      window,
      'MouseEvent',
    )!;
    try {
      // Older browsers expose mouse events only through document.createEvent.
      Object.defineProperty(window, 'MouseEvent', {
        value: undefined,
      });
      ngMocks.click(input);
      expect(input.checked).toBe(true);
    } finally {
      Object.defineProperty(window, 'MouseEvent', descriptor);
    }
  });

  it('matches a native click on content inside a wrapping label', () => {
    MockRender(
      '<label><span>Choose</span><input type="checkbox" /></label>',
    );
    const span = ngMocks.find<HTMLElement>('span').nativeElement;
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;

    // Older DOM runners forward clicks only from the label itself.
    span.click();
    const nativeChecked = input.checked;
    input.checked = false;
    ngMocks.click(span);
    expect(input.checked).toBe(nativeChecked);
  });

  it('lets a placeholder link inside a label behave like a native click', () => {
    MockRender(
      '<label><a>Choose</a><input type="checkbox" /></label>',
    );
    const link = ngMocks.find<HTMLAnchorElement>('a').nativeElement;
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;

    link.click();
    const nativeChecked = input.checked;
    input.checked = false;
    ngMocks.click(link);
    expect(input.checked).toBe(nativeChecked);
  });

  it('skips disabled checkboxes and keeps click coordinates lazy', () => {
    MockRender('<input type="checkbox" disabled />');
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const clicks: MouseEvent[] = [];
    input.addEventListener('click', (event: MouseEvent) =>
      clicks.push(event),
    );
    let reads = 0;
    const payload = {
      get x() {
        reads += 1;
        return 12;
      },
    };

    ngMocks.click(input, payload);
    expect(input.checked).toBe(false);
    expect(clicks.length).toBe(0);

    input.disabled = false;
    ngMocks.click(input, payload);
    expect(input.checked).toBe(true);
    expect(clicks.length).toBe(1);
    expect(reads).toBe(0);
    expect(clicks[0].x).toBe(12);
    expect(reads).toBe(1);
  });

  it('dispatches a form click when an input shadows closest', () => {
    MockRender('<form ngNoForm><input name="closest" /></form>');
    const form = ngMocks.find<HTMLFormElement>('form').nativeElement;
    let clicks = 0;
    form.addEventListener('click', () => {
      clicks += 1;
    });

    ngMocks.click(form);
    expect(clicks).toBe(1);
  });
});
