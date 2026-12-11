import {
  Component,
  Inject,
  inject,
  Injectable,
  InjectionToken,
  Pipe,
  PipeTransform,
} from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let factoryCalls = 0;
const PREFIX = new InjectionToken<string>('root dependency prefix', {
  factory: () => {
    factoryCalls += 1;

    return 'root token';
  },
  providedIn: 'root',
});

const LABEL = new InjectionToken<string>(
  'label without root registration',
);

@Component({
  selector: 'root-policy-label',
  standalone: true,
  template: '',
})
class LabelComponent {
  public constructor(@Inject(LABEL) public readonly label: string) {}
}

@Injectable({ providedIn: 'root' })
class FormatService {
  public readonly name: string = 'real service';
}

@Pipe({ name: 'rootPolicy', standalone: true })
class TargetPipe implements PipeTransform {
  public constructor(
    @Inject(PREFIX) public readonly prefix: string,
    public readonly service: FormatService,
  ) {}

  public transform(value: string): string {
    return `${this.prefix}: ${this.service.name}: ${value}`;
  }
}

@Component({
  imports: [TargetPipe],
  selector: 'root-policy-pipe-host',
  standalone: true,
  template: '{{ "value" | rootPolicy }}',
})
class HostComponent {
  public readonly service = inject(FormatService);
}

@Component({
  selector: 'root-policy-token',
  standalone: true,
  template: '',
})
class TokenComponent {
  public readonly prefix = inject(PREFIX);
}

describe('root-providers:declaration-tokens', () => {
  beforeEach(() => {
    factoryCalls = 0;
    ngMocks.defaultMock(PREFIX, () => 'mock token');
  });
  afterEach(() => {
    ngMocks.defaultMock(PREFIX);
    ngMocks.defaultMock(LABEL);
    ngMocks.defaultConfig(TargetPipe);
  });

  it('uses the ordinary token mock for a constructor token with no root registration', async () => {
    ngMocks.defaultMock(LABEL, () => 'mock label');
    await MockBuilder(LabelComponent).keep(LabelComponent, {
      rootDependencies: 'keep',
    });

    const target = MockRender(LabelComponent).point.componentInstance;
    expect(target.label).toBe('mock label');
  });

  it('keeps a pipe constructor token and honors an explicit service mock', async () => {
    const service = { name: 'explicit mock' };
    await MockBuilder(HostComponent)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(TargetPipe, { rootDependencies: 'keep' })
      .mock(FormatService, service, { precise: true });

    const fixture = MockRender(HostComponent);
    const pipe = ngMocks.findInstance(fixture, TargetPipe);

    expect(pipe.service).toBe(service);
    expect(ngMocks.formatText(fixture)).toBe(
      'root token: explicit mock: value',
    );
    expect(factoryCalls).toBe(1);
  });

  it('mocks a pipe constructor token and honors an explicit kept service', async () => {
    await MockBuilder(HostComponent)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(TargetPipe, { rootDependencies: 'mock' })
      .keep(FormatService);

    const fixture = MockRender(HostComponent);
    const pipe = ngMocks.findInstance(fixture, TargetPipe);

    expect(pipe.service).toBe(
      fixture.point.componentInstance.service,
    );
    expect(ngMocks.formatText(fixture)).toBe(
      'mock token: real service: value',
    );
    expect(factoryCalls).toBe(0);
  });

  it('mocks a root token discovered only by field injection', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(TokenComponent, { rootDependencies: 'mock' });

    const target = MockRender(TokenComponent).point.componentInstance;

    expect(target.prefix).toBe('mock token');
    expect(factoryCalls).toBe(0);
  });

  it('ignores the default dependency setting of an explicitly mocked pipe', async () => {
    ngMocks.defaultConfig(TargetPipe, { rootDependencies: 'keep' });
    await MockBuilder(HostComponent).mock(TargetPipe);

    const fixture = MockRender(HostComponent);

    expect(
      isMockOf(ngMocks.findInstance(fixture, TargetPipe), TargetPipe),
    ).toBe(true);
    expect(
      isMockOf(
        fixture.point.componentInstance.service,
        FormatService,
      ),
    ).toBe(true);
    expect(factoryCalls).toBe(0);
  });
});
