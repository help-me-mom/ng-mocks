import { TestBed } from '@angular/core/testing';
import {
  FormControl,
  FormGroup,
  FormGroupDirective,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:form-buttons', () => {
  it('submits pending edits through the reactive form button', () => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
    });
    const name = new FormControl('initial', { updateOn: 'submit' });
    const form = new FormGroup({ name });
    const events: Event[] = [];
    MockRender(
      `
        <form [formGroup]="form" (ngSubmit)="save($event)">
          <input formControlName="name" />
          <button type="submit">Save</button>
        </form>
      `,
      { form, save: (event: Event) => events.push(event) },
    );
    const directive = ngMocks.findInstance(FormGroupDirective);

    // Angular commits this edit only when the form handles a native submit event.
    ngMocks.change('input', 'updated');
    expect(name.value).toBe('initial');
    expect(directive.submitted).toBe(false);

    ngMocks.click('button');
    expect(name.value).toBe('updated');
    expect(directive.submitted).toBe(true);
    expect(events.length).toBe(1);
    expect(events[0].defaultPrevented).toBe(true);
  });

  it('lets a click listener cancel a submit input', () => {
    MockRender('<form ngNoForm><input type="submit" /></form>');
    const form = ngMocks.find<HTMLFormElement>('form').nativeElement;
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let submits = 0;
    form.addEventListener('submit', (event: Event) => {
      event.preventDefault();
      submits += 1;
    });
    const cancel = (event: Event) => event.preventDefault();
    input.addEventListener('click', cancel);

    ngMocks.click(input);
    expect(submits).toBe(0);

    input.removeEventListener('click', cancel);
    ngMocks.trigger('input', 'click');
    expect(submits).toBe(1);
  });

  it('matches a native click on content inside the default submit button', () => {
    MockRender(
      '<form ngNoForm><button><span>Save</span></button></form>',
    );
    const form = ngMocks.find<HTMLFormElement>('form').nativeElement;
    const span = ngMocks.find<HTMLElement>('span').nativeElement;
    let submits = 0;
    form.addEventListener('submit', (event: Event) => {
      event.preventDefault();
      submits += 1;
    });

    // Older DOM runners activate only the clicked element.
    span.click();
    const nativeSubmits = submits;
    submits = 0;
    ngMocks.click(span);
    expect(submits).toBe(nativeSubmits);
  });

  it('matches a native reset button click', () => {
    MockRender(
      '<form ngNoForm><input value="initial" /><button type="reset">Reset</button></form>',
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const button =
      ngMocks.find<HTMLButtonElement>('button').nativeElement;

    // Some older DOM runners do not implement reset button activation.
    input.value = 'edited';
    button.click();
    const nativeValue = input.value;
    input.value = 'edited';
    ngMocks.click(button);
    expect(input.value).toBe(nativeValue);
  });

  it('matches a native click on a submit image associated by form id', () => {
    MockRender(
      '<form ngNoForm id="save"></form><input type="image" form="save" alt="Save" />',
    );
    const form = ngMocks.find<HTMLFormElement>('form').nativeElement;
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    let submits = 0;
    form.addEventListener('submit', (event: Event) => {
      event.preventDefault();
      submits += 1;
    });

    input.click();
    const nativeSubmits = submits;
    submits = 0;
    ngMocks.click(input);
    expect(submits).toBe(nativeSubmits);
  });

  it('leaves reset inputs idle when the click is canceled', () => {
    MockRender(
      '<form ngNoForm><input value="initial" /><input type="reset" /></form>',
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const reset =
      ngMocks.find<HTMLInputElement>('[type="reset"]').nativeElement;
    input.value = 'edited';
    const cancel = (event: Event) => event.preventDefault();
    reset.addEventListener('click', cancel);
    ngMocks.click(reset);
    expect(input.value).toBe('edited');

    reset.removeEventListener('click', cancel);
    reset.click();
    const nativeValue = input.value;
    input.value = 'edited';
    ngMocks.click(reset);
    expect(input.value).toBe(nativeValue);
  });
});
