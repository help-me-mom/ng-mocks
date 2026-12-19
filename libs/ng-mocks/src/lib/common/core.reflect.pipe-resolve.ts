import { Pipe } from '@angular/core';

import collectDeclarations from '../resolve/collect-declarations';

import coreReflectBodyCatch from './core.reflect.body-catch';
import { resolveQueuedValue } from './ng-mocks-template-overrides';

export default (def: any): Pipe & { standalone?: boolean } =>
  coreReflectBodyCatch((arg: any) => {
    const pipe = collectDeclarations(arg).Pipe;
    if (pipe) {
      const name = resolveQueuedValue(arg, 'name', pipe.name);
      const pure = resolveQueuedValue(arg, 'pure', pipe.pure);
      return name === pipe.name && pure === pipe.pure ? pipe : { ...pipe, name, pure };
    }

    throw new Error('Cannot resolve declarations');
  })(def);
