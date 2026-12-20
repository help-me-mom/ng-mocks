import {
  Injectable,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class PipeService {}

@Pipe({ name: 'label', ['standalone' as never]: false })
class TargetPipe implements PipeTransform {
  public transform(value: string) {
    return 'source ' + value;
  }
}

@Pipe({ name: 'label', ['standalone' as never]: false })
class FakePipe implements PipeTransform {
  public transform(value: string) {
    return 'replacement ' + value;
  }
}

@NgModule({ declarations: [TargetPipe], exports: [TargetPipe] })
class TargetModule {}

@NgModule({ declarations: [FakePipe], providers: [PipeService] })
class PrivateLabelModule {}

describe('ng-mocks-global-replace:guts owner', () => {
  it('uses the owner of the replacement through a re-export', () => {
    @NgModule({
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [PipeService],
    })
    class LabelModule {}
    @NgModule({ imports: [LabelModule], exports: [LabelModule] })
    class SharedLabelModule {}
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(SharedLabelModule, TargetModule),
      );
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
    }
  });

  it('uses a replacement from the module that imports its source', () => {
    @NgModule({
      imports: [TargetModule],
      declarations: [FakePipe],
      exports: [FakePipe],
      providers: [PipeService],
    })
    class LabelModule {}
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(LabelModule, TargetModule),
      );
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
    }
  });

  it('uses a private replacement declared by a nested import', () => {
    @NgModule({ imports: [PrivateLabelModule] })
    class LabelModule {}
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(LabelModule, TargetModule),
      );
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
    }
  });

  it('uses the private replacement without declaring it in another module', () => {
    ngMocks.globalReplace(TargetPipe, FakePipe);
    try {
      const metadata = ngMocks.guts(PrivateLabelModule, TargetModule);
      expect(metadata.declarations).not.toContain(FakePipe);
      TestBed.configureTestingModule(metadata);
      expect(
        ngMocks.formatText(MockRender('{{ "label" | label }}')),
      ).toBe('replacement label');
      expect(ngMocks.get(PipeService) instanceof PipeService).toBe(
        true,
      );
    } finally {
      ngMocks.globalWipe(TargetPipe);
    }
  });
});
