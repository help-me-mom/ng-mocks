import {
  Component,
  ContentChild,
  Directive,
  Injectable,
  TemplateRef,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class RenderSettings {
  public render = 'original';
  public dependency = 'original';
}

@Directive({
  selector: '[dataOptions]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class DataDirective extends RenderSettings {}

@Injectable()
class Base {
  public dependency = 'original';

  public render(): string {
    return 'original';
  }
}

@Directive({
  selector: '[showOptions]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective extends Base {}

@Component({
  selector: 'named-blocks',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent extends Base {
  @ContentChild('header', {} as never)
  public header?: TemplateRef<string>;
}

describe('MockBuilder:inherited render options', () => {
  it('leaves injectable stub getters unread until the instance is used', async () => {
    let reads = 0;
    let label = 'first';
    await MockBuilder().mock(DataDirective, {
      get render() {
        reads += 1;
        return label;
      },
      get dependency() {
        reads += 1;
        return label;
      },
    });
    const instance = ngMocks.findInstance(DataDirective);
    expect(reads).toBe(0);

    label = 'updated';
    expect(instance.render).toBe('updated');
    expect(instance.dependency).toBe('updated');
    expect(reads).toBe(2);
  });

  it('keeps a string field named render as an injectable stub', async () => {
    await MockBuilder().mock(DataDirective, { render: 'stub' });

    expect(ngMocks.findInstance(DataDirective).render).toBe('stub');
  });

  it('keeps a method named render as an injectable stub', async () => {
    const render = () => 'stub';
    await MockBuilder().mock(TargetDirective, { render });

    expect(ngMocks.findInstance(TargetDirective).render).toBe(render);
  });

  it('keeps a non-boolean dependency field as an injectable stub', async () => {
    await MockBuilder().mock(TargetDirective, { dependency: 'stub' });

    expect(ngMocks.findInstance(TargetDirective).dependency).toBe(
      'stub',
    );
  });

  it('omits a declaration that is requested only as a dependency', () => {
    const metadata = MockBuilder()
      .mock(TargetDirective, { dependency: true })
      .build();

    expect(metadata.declarations).toEqual([]);
  });

  it('renders a structural directive with an injectable base', async () => {
    await MockBuilder().mock(TargetDirective, { render: true });

    const fixture = MockRender('<div *showOptions>visible</div>');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('renders a named template with its context on a component with an injectable base', async () => {
    await MockBuilder().mock(TargetComponent, {
      render: { header: { $implicit: 'visible' } },
    });

    const fixture = MockRender(
      '<named-blocks><ng-template #header let-text>{{text}}</ng-template></named-blocks>',
    );
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });
});
