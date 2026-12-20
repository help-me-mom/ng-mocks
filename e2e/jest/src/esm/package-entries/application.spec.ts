import {
  Component,
  createComponent,
  Injectable,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createApplication } from '@angular/platform-browser';
import { MockProvider } from 'ng-mocks';

@Injectable()
class Logger {
  public log(message: string) {
    return message;
  }
}

@Component({
  selector: 'application-page',
  standalone: true,
  template: '',
  providers: [MockProvider(Logger)],
})
class PageComponent {}

/**
 * An application can use MockProvider without a TestBed injector.
 * Create a standalone page after resetting TestBed and check its local mock.
 */
describe('MockProvider:application', () => {
  it('creates a page outside the TestBed environment', async () => {
    // Jest isolates the test environment of this file from the other suites.
    TestBed.resetTestEnvironment();
    const app = await createApplication();
    try {
      const page = createComponent(PageComponent, {
        environmentInjector: app.injector,
      });
      try {
        const logger = page.injector.get(Logger);
        logger.log('message');
        expect(logger.log).toHaveBeenCalledWith('message');
      } finally {
        page.destroy();
      }
    } finally {
      app.destroy();
    }
  });
});
