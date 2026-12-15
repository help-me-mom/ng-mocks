import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

// A form in another window has its own HTMLFormElement constructor.
export const isForm = (element: object): boolean =>
  Object.prototype.toString.call(element) === '[object HTMLFormElement]';

// Named controls on a form can hide inherited DOM getters and methods.
const readNative = <K extends keyof HTMLElement>(element: HTMLElement, key: K): HTMLElement[K] => {
  const value = element[key];
  if (value && typeof value === 'object' && isForm(element)) {
    const descriptor = helperExtractPropertyDescriptor(Object.getPrototypeOf(element), key)!;
    return descriptor.get ? Function.prototype.call.call(descriptor.get, element) : descriptor.value;
  }

  return value;
};

export const callNative = <K extends 'dispatchEvent' | 'getAttribute' | 'hasAttribute' | 'matches'>(
  element: HTMLElement,
  key: K,
  arg: Parameters<HTMLElement[K]>[0],
): ReturnType<HTMLElement[K]> => Function.prototype.call.call(readNative(element, key), element, arg);

export default readNative;
