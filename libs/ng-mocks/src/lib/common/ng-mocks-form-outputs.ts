import helperCreateClone from '../mock-service/helper.create-clone';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreForm from './core.form';
import { isReference, readField } from './core.helpers';
import { observeListeners } from './ng-mocks-form-events';
import { originals, replaceMethod, replaceProperty } from './ng-mocks-form-overrides';

type OutputHandler = (...values: unknown[]) => unknown;
const outputMethods = ['next', 'error', 'complete'] as const;
const isOutputHandler = (value: unknown): value is OutputHandler => typeof value === 'function';

// A parent's output handler can register a preview on the same input.
// Keep those listeners outside the accessor's setup and cleanup groups.
const outputHandler = (handle: OutputHandler, forwarded?: object, observer?: object) =>
  function (this: unknown, ...values: unknown[]) {
    // Older RxJS uses a context with its own unsubscribe method.
    const context = this === forwarded ? observer : this;
    return observeListeners(
      new Set(),
      () => handle.apply(context, values),
      () => false,
    );
  };

const observeDelivery = (target: unknown, key: string) => {
  const method = helperExtractPropertyDescriptor(target, key)?.value;
  if (isReference(target) && isOutputHandler(method) && !originals.get(target)?.has(key)) {
    replaceMethod(target, key, helperCreateClone(method, undefined, undefined, outputHandler(method)));
  }
};

// Angular emits synchronously inside the accessor's change callback. A parent
// can subscribe to the control or its group before the directive even exists.
export const observeControlChanges = (directive: object) => {
  // The directive emits ngModelChange separately from the control's streams.
  observeDelivery(readField(directive, 'update'), 'emit');
  let control = readField(directive, 'control') ?? readField(directive, 'form');
  while (control instanceof coreForm.AbstractControl) {
    observeDelivery(readField(control, 'valueChanges'), 'emit');
    observeDelivery(readField(control, 'statusChanges'), 'emit');
    // The public events observable, when present, forwards this subject.
    observeDelivery(readField(control, '_events'), 'next');
    control = readField(control, '_parent');
  }
};

// Some Subscribables return only an unsubscribe handle. Forward the observer's
// callbacks with the original receiver, including handlers replaced after setup.
const outputObserver = (observer: object) => {
  // A Subject is also an observer and has unsubscribe, but no teardown list.
  if ('add' in observer && 'unsubscribe' in observer) {
    // Keep the subscriber identity and teardown list. EventEmitter binds these
    // methods during subscribe, and an operator can deliver a value on completion.
    for (const key of outputMethods) {
      observeDelivery(observer, key);
    }
    return observer;
  }
  const forwarded = Object.create(observer);
  for (const key of outputMethods) {
    if (key in observer) {
      Object.defineProperty(forwarded, key, {
        get: () => {
          const method = (observer as Partial<Record<typeof key, unknown>>)[key];
          return isOutputHandler(method) ? outputHandler(method, forwarded, observer) : method;
        },
      });
    }
  }
  return forwarded;
};

const observeOutput = (output: unknown) => {
  const subscribe = helperExtractPropertyDescriptor(output, 'subscribe')?.value;
  if (isReference(output) && typeof subscribe === 'function' && !originals.get(output)?.has('subscribe')) {
    replaceMethod(
      output,
      'subscribe',
      helperCreateClone(subscribe, undefined, undefined, function (this: object, ...args: unknown[]) {
        const handle = args[0];
        if (handle && typeof handle === 'object') {
          args[0] = outputObserver(handle);
        } else {
          // Positional subscribe can omit next and supply only error or complete.
          for (let index = 0; index < args.length && index < outputMethods.length; index += 1) {
            const callback = args[index];
            if (isOutputHandler(callback)) {
              args[index] = outputHandler(callback);
            }
          }
        }
        return subscribe.apply(this, args);
      }),
    );
  }
};

export const observeFormOutput = (instance: object, key: string) => {
  const descriptor = helperExtractPropertyDescriptor(instance, key);
  const get = descriptor?.get;
  if (get) {
    // Let Angular decide whether to read the output at all.
    replaceProperty(instance, key, {
      ...descriptor,
      get() {
        const output = get.call(this);
        observeOutput(output);
        return output;
      },
    });
  } else {
    observeOutput(descriptor?.value);
  }
};
