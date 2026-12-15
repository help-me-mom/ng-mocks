import { InjectionToken } from '@angular/core';

import { AnyDeclaration } from '../common/core.types';

export default (provide: AnyDeclaration<unknown>, useFactory: () => unknown) => {
  // The mock can connect its own proxy without resolving the other multi providers on the element.
  const proxy = new InjectionToken('ng-mocks form proxy');

  return [
    { provide: proxy, useFactory },
    { provide, multi: true, useExisting: proxy },
  ];
};
