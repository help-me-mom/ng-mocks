import { NgIf } from '@angular/common';
import {
  Component,
  inject,
  Injectable,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, NG_MOCKS_ROOT_PROVIDERS } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {
  readonly value = 'real';
}

@Injectable()
class NodeService {
  readonly root = inject(RootService);
}

@Component({
  selector: 'scope-owner',
  standalone: true,
  template:
    '<span class="node">{{ node.root.value }}</span><span class="direct">{{ direct.value }}</span>',
})
class OwnerComponent {
  readonly node = inject(NodeService);
  readonly direct = inject(RootService);
}

@Component({
  imports: [NgIf, OwnerComponent],
  providers: [NodeService],
  standalone: true,
  template:
    '<ng-template #source><scope-owner *ngIf="shown"></scope-owner></ng-template>',
})
class SourceComponent {
  @ViewChild('source', { static: true })
  source!: TemplateRef<unknown>;
  shown = false;
}

@Component({
  standalone: true,
  template: '<ng-container #destination></ng-container>',
})
class DestinationComponent {
  @ViewChild('destination', { read: ViewContainerRef, static: true })
  destination!: ViewContainerRef;
}

describe('root-providers:transplanted-node-provider', () => {
  it('inherits providers from the template declaration with native TestBed', () => {
    TestBed.configureTestingModule({
      imports: [SourceComponent, DestinationComponent],
    });
    const source = TestBed.createComponent(SourceComponent);
    const destination = TestBed.createComponent(DestinationComponent);
    source.detectChanges();
    destination.detectChanges();

    const view =
      destination.componentInstance.destination.createEmbeddedView(
        source.componentInstance.source,
      );
    view.detectChanges();
    source.componentInstance.shown = true;
    view.detectChanges();
    expect(
      destination.nativeElement.querySelector('.node').textContent,
    ).toBe('real');
    expect(
      destination.nativeElement.querySelector('.direct').textContent,
    ).toBe('real');
  });

  it('uses the node provider from the declaring view even after insertion in another fixture', async () => {
    await MockBuilder()
      .keep(SourceComponent, { shallow: false })
      .keep(DestinationComponent)
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(OwnerComponent, { rootDependencies: 'mock' });

    const source = TestBed.createComponent(SourceComponent);
    const destination = TestBed.createComponent(DestinationComponent);
    source.detectChanges();
    destination.detectChanges();

    // The owner is created after the view was inserted in the other fixture.
    const view =
      destination.componentInstance.destination.createEmbeddedView(
        source.componentInstance.source,
      );
    view.detectChanges();
    source.componentInstance.shown = true;
    view.detectChanges();

    // The node provider runs its own factory. The owner mocks only its direct root request.
    expect(
      destination.nativeElement.querySelector('.node').textContent,
    ).toBe('real');
    expect(
      destination.nativeElement.querySelector('.direct').textContent,
    ).toBe('');
    expect(TestBed.inject(RootService).value).toBe('real');
  });
});
