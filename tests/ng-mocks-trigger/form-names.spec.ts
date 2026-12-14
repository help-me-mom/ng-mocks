import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:form-names', () => {
  it('reads the parent of a form in another document', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    try {
      const body = frame.contentDocument!.body;
      body.innerHTML =
        '<fieldset disabled><form id="settings"><input id="target"></form></fieldset>' +
        '<input form="settings" name="parentElement">';
      const input = body.querySelector('input')!;
      let focuses = 0;
      input.addEventListener('focus', () => {
        focuses += 1;
      });

      ngMocks.trigger(input, 'focus');
      expect(focuses).toBe(0);
    } finally {
      frame.remove();
    }
  });

  it('respects a disabled fieldset when a form control shadows parentElement', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender(
      `
        <fieldset disabled>
          <form id="settings" ngNoForm>
            <input id="target" (focus)="record($event)" />
          </form>
        </fieldset>
        <input form="settings" name="parentElement" />
      `,
      { record: (event: Event) => targets.push(event.target) },
    );
    const target = ngMocks.find('#target');

    // The associated control is outside the fieldset. It is not the form's parent.
    ngMocks.trigger(target, 'focus');
    expect(targets.length).toBe(0);

    ngMocks.find<HTMLFieldSetElement>(
      'fieldset',
    ).nativeElement.disabled = false;
    ngMocks.trigger(target, 'focus');
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(target.nativeElement);
  });

  it('clicks the form when a control is named disabled', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender(
      '<form ngNoForm (click)="record($event)"><input name="disabled" disabled /></form>',
      { record: (event: Event) => targets.push(event.target) },
    );
    const form = ngMocks.find('form');

    // The disabled input can appear as form.disabled in a browser.
    ngMocks.click('input');
    expect(targets.length).toBe(0);
    ngMocks.click('form');
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(form.nativeElement);
  });

  it('dispatches the supplied event when a control shadows dispatchEvent', () => {
    const events: Event[] = [];
    MockRender(
      '<form ngNoForm (reset)="record($event)"><input name="dispatchEvent" /></form>',
      { record: (event: Event) => events.push(event) },
    );
    const form = ngMocks.find('form');
    const event = ngMocks.event('reset');

    ngMocks.trigger(form, event);
    expect(events.length).toBe(1);
    expect(events[0]).toBe(event);
    expect(event.target).toBe(form.nativeElement);
  });

  it('keeps the form as the native click target when a control is named nativeElement', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender(
      '<form ngNoForm (click)="record($event)"><input name="nativeElement" /></form>',
      { record: (event: Event) => targets.push(event.target) },
    );
    const form = ngMocks.find('form').nativeElement;

    // A click redirected to the input would also reach the form by bubbling.
    ngMocks.click(form);
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(form);
  });

  it('accepts a native form with a control named nativeNode', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender(
      '<form ngNoForm (reset)="record($event)"><input name="nativeNode" /></form>',
      { record: (event: Event) => targets.push(event.target) },
    );
    const form: HTMLFormElement = ngMocks.find('form').nativeElement;
    const event = ngMocks.event('reset');

    ngMocks.trigger(form, event);
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(form);
    expect(event.target).toBe(form);
  });

  it('accepts a native form with a control named debugElement', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender(
      '<form ngNoForm (reset)="record($event)"><input name="debugElement" /></form>',
      { record: (event: Event) => targets.push(event.target) },
    );
    const form = ngMocks.find('form').nativeElement;

    ngMocks.trigger(form, 'reset');
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(form);
  });
});
