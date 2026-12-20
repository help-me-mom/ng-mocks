import { MockRender, ngMocks } from 'ng-mocks';

/**
 * A click on a nested element can activate a command or popover button.
 * Compare button and input activation with native clicks and check that
 * cancelling the click prevents the default action.
 */
describe('ng-mocks-trigger:click targets', () => {
  it('matches a button click that opens a popover and respects cancellation', () => {
    MockRender(
      '<button type="button" popovertarget="menu">Open</button><div id="menu" popover>Menu</div>',
    );
    const button =
      ngMocks.find<HTMLButtonElement>('button').nativeElement;
    const menu = ngMocks.find<HTMLElement>('#menu').nativeElement;
    let opens = 0;
    menu.addEventListener('beforetoggle', (event: Event) => {
      opens += 1;
      // Keep the popover closed so both clicks request the same change.
      event.preventDefault();
    });

    button.click();
    const nativeOpens = opens;
    opens = 0;
    const cancel = (event: Event) => event.preventDefault();
    button.addEventListener('click', cancel);
    ngMocks.click(button);
    expect(opens).toBe(0);

    button.removeEventListener('click', cancel);
    ngMocks.click(button);
    expect(opens).toBe(nativeOpens);
  });

  it('matches a native click on an input with a popover target', () => {
    MockRender(
      '<input type="button" popovertarget="choices" /><div id="choices" popover>Choices</div>',
    );
    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    const choices =
      ngMocks.find<HTMLElement>('#choices').nativeElement;
    let opens = 0;
    choices.addEventListener('beforetoggle', (event: Event) => {
      opens += 1;
      event.preventDefault();
    });

    input.click();
    const nativeOpens = opens;
    opens = 0;
    ngMocks.trigger(input, 'click');
    expect(opens).toBe(nativeOpens);
  });

  it('matches a native click on the content of a command button', () => {
    MockRender(
      '<button type="button" commandfor="panel" command="--show"><span>Show</span></button><div id="panel"></div>',
    );
    const label = ngMocks.find<HTMLElement>('span').nativeElement;
    const panel = ngMocks.find<HTMLElement>('#panel').nativeElement;
    let commands = 0;
    panel.addEventListener('command', () => {
      commands += 1;
    });

    label.click();
    const nativeCommands = commands;
    commands = 0;
    ngMocks.trigger(label, 'click');
    expect(commands).toBe(nativeCommands);
  });
});
